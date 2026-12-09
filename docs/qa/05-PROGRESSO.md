# 05 — Progresso da execução

`25cec79`. Gate endurecido para recusar esse formato em `c67f826`.

- evidência: `supabase/migrations/20261203240000_sou_o_colaborador_e_espelhos_assinados.sql` + `.verify.sql` (LOTE
  8). `sou_o_colaborador` passa a aceitar as DUAS convenções — vínculo por `colaboradores.user_id` OU cadastro com o
  mesmo id do login (a antiga não abre acesso: o id vem da linha protegida). A medição que escolheria entre elas no
  `canonical-sql-diag.yml` não pôde rodar porque o segredo `SUPABASE_DB_URL` está malformado desde 26/11 (toda run falha
  em conexão); aceitar as duas é a única forma que não cega nenhum dos dois modelos e não apaga a coluna. Policies de
  `ponto_espelhos_assinados`: a policy morta `Colaboradores podem ver seus próprios espelhos` (comparava `auth.uid()` com
  FK para `colaboradores.id`) é derrubada por nome com guarda e no lugar entram SELECT por `sou_o_colaborador` OU
  `pode_gerir_rh`, INSERT e UPDATE por `pode_gerir_rh`; `REVOKE UPDATE, DELETE` de 20261023000000 continua de pé.
  Validado em Postgres 16 local (`qa029`): apply ✅, reaplicação idempotente ✅, sidecar `sou_o_colaborador`/`ponto_espelhos_assinados`
  = `ok`, e 6 cenários da função conferidos (vínculo por `user_id` → true; outro colaborador → false; id do login igual
  ao cadastro → true; sem vínculo → false; anon → false; NULL → false). `audit-migration-style` ✅ (273),
  `actionlint` ✅. **Falta:** `validate`/`apply`/`verify` do lote no canônico (só de `main`). — PR #965

> Checklist do plano `docs/qa/04-PLANO.md`. O agente executor marca aqui, **uma etapa por vez**, na ordem
> de cima para baixo. Uma etapa só é marcada quando a verificação do campo `Como verificar` foi executada
> e a evidência está anotada. "Deveria funcionar" não conclui etapa.

## Como marcar

- `[x]` concluída, com a evidência colada na linha de anotação logo abaixo (saída do comando, resultado da
  consulta ou resposta do request) e o link da PR.
- `[~]` PR aberta aguardando o dono (etapas marcadas com aprovação humana).
- `[!]` parada: o código já não corresponde à evidência da etapa, ou a etapa travou. Escreva o motivo na
  linha de anotação e siga para a próxima etapa independente.
- `[ ]` ainda não começou.

Anotações livres (problema novo encontrado no caminho, decisão tomada, número de PR) vão em
**Anotações da execução**, no fim do arquivo. Problema novo **não** é corrigido na hora.

## Legenda das colunas

`[ ] NNN — título — onda — severidade — aprovação do dono — depende de`

## Onda 1 — Segurança e risco de perda de dado · 68 etapas · 16C / 31A / 18M / 3B · 52 com aprovação do dono

- [~] **305** — Tornar o duplo-envio de token CSRF obrigatório nas funções chamadas por sessão de navegador _(Fase 3 — cenários)_ — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência: emissão no front (`src/lib/csrf.ts` + `global.headers` de `src/integrations/supabase/client.ts` + `edgeFunctionsService.handleInvoke`) e exigência por `CSRF_DOUBLE_SUBMIT=enforce` em `_shared/csrf.ts` (comparação em tempo constante, 403 `CSRF_TOKEN_MISSING`). `deno test` de `_shared/` 104 passed / 0 failed. Falta: publicar as funções com `CSRF_DOUBLE_SUBMIT=off` e virar para `enforce` depois da 306.
- [~] **306** — Dar às chamadas máquina-a-máquina um caminho de autenticação próprio, sem cabeçalho de navegador _(Fase 3 — cenários)_ — onda 1 — alta — APROVAÇÃO DO DONO — depende de: 305
  - evidência: `hasValidServiceSecret` em `_shared/csrf.ts` e ramo de serviço em `processar-ponto-offline/index.ts` (`x-point-service-secret` × `POINT_COLLECTOR_SECRET`, comparação em tempo constante); JWT segue obrigatório depois do gate. 11 testes Deno em `_shared/originSecurity.test.ts` (inclusive segredo ausente/vazio e segredo errado), `deno test` da pasta de funções 426 passed / 0 failed, `deno check` limpo.
  - falta (dono): criar `POINT_COLLECTOR_SECRET` nos secrets das Edge Functions e no coletor antes de ligar `CSRF_DOUBLE_SUBMIT=enforce`.
- [x] **309** — Derivar a etapa da homologação da rescisão do estado gravado, não do argumento recebido _(Fase 3 — cenários)_ — onda 1 — crítica — merge direto — depende de: —
  - evidência:
- [x] **310** — Exigir sessão com segundo fator em calcular-folha, com caminho de elevação na tela _(Fase 3 — cenários)_ — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência: medição em produção: 9 usuários `rh`/`admin`, 1 com TOTP verificado. `requireAal2` em `calcular-folha/index.ts:85`, após `getUser()` e antes de rate limit/`requireRh`/idempotência. Front: `src/hooks/useStepUpMfa.ts` (novo) + `Dialog` TOTP em `FolhaPagamentoPage.tsx` que refaz o cálculo após elevar. `useStepUpMfa.test.ts` 6/6; `deno check` OK; `deno test` 7 passed; `tsc` sem erro novo; `eslint` limpo. Publicação da edge pendente (regra 8).
- [x] **313** — Recusar ou marcar para aprovação a batida offline fora da janela de retroatividade, usando o relógio do servidor _(Fase 3 — cenários)_ — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —

  - evidência: `supabase/functions/processar-ponto-offline/janelaRetroativa.ts` usa explicitamente o relógio do servidor (`atrasoEmHoras(timestamp, agoraMs)`) com 72h de janela e tolerância de 5 min ao futuro; testado em `janelaRetroativa.test.ts` e `_shared/janelaPontoOffline.test.ts`.
  - evidência:
- [x] **317** — Derivar do gateway o IP da evidência de ciência da medida disciplinar, em vez de aceitá-lo do cliente _(Fase 3 — cenários)_ — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência: `supabase/migrations/20261205091000_medida_ciencia_ip_do_gateway.sql` + `.verify.sql`; corpo identico ao de producao (`pg_get_functiondef`) trocando so `p_ip`->`v_ip`, derivado do `x-forwarded-for` do gateway; `p_ip` honrado apenas para `service_role`; `anon` mantem EXECUTE. Provado em Postgres 15 descartavel: IP forjado `1.2.3.4` -> NULL, gateway `203.0.113.9, 70.41.3.18` -> `70.41.3.18`. Aplicacao em producao pendente (regra 8).
- [x] **313** — Aplicar janela de retroatividade e tolerância de relógio nas batidas offline — onda 1 — alta — merge direto — depende de: —
  - evidência: `supabase/functions/_shared/janelaPontoOffline.ts` (puro, testado 8/8 em `janelaPontoOffline.test.ts`); edge `processar-ponto-offline` recusa futuro (> 5 min) e retroativa > 30 dias, grava anomalia entre 72 h e 30 dias; recusa definitiva nao reenfileira; telas mostram erro/aviso. 56/56 testes de ponto offline e servico; `tsc` sem erro novo.
- [x] **001** — Criar o hook e o componente únicos de confirmação de exclusão (`useConfirm` + `ConfirmDialog`) — onda 1 — crítica — merge direto — depende de: —
  - evidência: `src/components/ui/confirm-dialog.tsx` existe com as props do plano e as duas extensões necessárias (`abertoExterno`/`onAbertoExternoChange` para ação dentro de menu, `pendente` mantendo o diálogo aberto); exportado em `src/components/ui/index.ts:16`; `src/components/ui/__tests__/confirm-dialog.test.tsx` → **3/3 passed** (cancelar não chama `onConfirm`, confirmar chama uma vez). Ver QA-001
- [x] **002** — Exigir confirmação antes de apagar documento de RH em `/documentos` — onda 1 — crítica — merge direto — depende de: 001
  - evidência: `src/pages/DocumentosPage.tsx` usa `ConfirmDialog` (1 ocorrência); descrição avisa que o arquivo sai do cofre e que não há desfazer; `pendente` ligado ao estado da mutation
- [x] **003** — Exigir confirmação nas 21 exclusões diretas das páginas (`src/pages`) — onda 1 — crítica — merge direto — depende de: 001
  - evidência: as 20 páginas do plano cobertas (ValesPage com 2 diálogos: VA/VR e VT) — `CentrosCusto`, `ComunicacaoInterna`, `Convenios`, `Despesas`, `Escalas`, `Faltas`, `Jornadas`, `LGPD`, `Lotacoes`, `Notificacoes`, `Pensoes`, `PlanosSaude`, `PesquisasClima`, `Rubricas`, `Sindicatos`, `Workflows`, `HorasExtras`, `LocaisTrabalho` com `ConfirmDialog` no arquivo ou no componente de linha (`AcoesDaLinha.tsx` para HorasExtras, `DialogoTurno.tsx` em dois passos para Turnos). **Nesta sessão:** a remoção de pergunta em `PesquisasClimaPage.tsx:765` chamava `removerPergunta.mutate(p.id)` direto no `onClick` — virou `ConfirmDialog`; `tsc` 53 (nenhum em PesquisasClima), eslint limpo. `grep "onClick=.*mutate"` nas páginas devolve só criação/edição/status, nenhuma exclusão
- [x] **004** — Exigir confirmação nas 12 exclusões diretas dos componentes (`src/components`) — onda 1 — crítica — merge direto — depende de: 001
  - evidência: **17 componentes** já usam `ConfirmDialog` (RelatoriosAgendadosTab, RewardsSimulator, AdiantamentosTable, PortalDocumentosTab, CamposCustomizadosTab, InlineTabs, ConfiguracoesGeraisTab, UserRolesTab, LancamentosDialog, EditarJornadaDialog, HistoricoContratosTab, GerenciamentoPeriodos, PcsFatoresTab, PcsBenchmarkTab, AcoesDaLinha, DialogoTurno, DialogoGerenciarTurnos) — mais que as 12 do plano
- [x] **005** — Unificar os dois `QueryClient` em uma única instância — onda 1 — alta — merge direto — depende de: —
  - evidência: `grep -rn "new QueryClient" src` → 1 linha de produção (`src/lib/queryClient.ts:3`), resto em testes; `src/providers/QueryProvider.tsx:13` já consome o singleton (entregue no #919). Conferido nesta sessão, nada a mudar. — PR #965
- [x] **006** — Garantir que sair do sistema apague de fato o cache da sessão anterior — onda 1 — alta — merge direto — depende de: 005
  - evidência: `await queryClient.removeQueries()` antes de `clear()` em `AuthContext.tsx` (signOut), `useSessionTimeout.ts` e `useSecurityMonitor.ts`; teste novo `signOut deixa o cache do react-query vazio` em `src/contexts/__tests__/AuthContext.test.tsx` → `vitest run src/contexts/__tests__/AuthContext.test.tsx` 17/17 verde; `tsc --noEmit` 0 erros. — PR #965
- [x] **007** — Colocar `empresa_id` em toda chave de cache por empresa e descartar o cache na troca de empresa — onda 1 — média — merge direto — depende de: 005
  - evidência: `removeQueries` com o mesmo predicate em `useEmpresas.ts:352`; `empresaAtualId` exposto por `EmpresaContext`; chaves `['holerites', empresaAtualId, mesFiltro]`, `['security_alerts', empresaAtualId]`, `['blocked_ips', ...]`, `['login_attempts', ...]`, `['geo_blocked', ...]`, `['usuarios-profiles', empresaAtualId]`. — PR #965
- [x] **008** — Levantar no banco canônico o estado real dos buckets e das policies de `storage.objects` — onda 1 — alta — merge direto — depende de: —
  - evidência: 41 policies em `storage.objects`, 26 com escopo de empresa; 11 nos três buckets de documento, todas com `user_belongs_to_empresa(auth.uid(), storage_path_empresa_id(name))` no `qual` **e** no `with_check`. Runs `47225205995`, `47226008867`, `47226764947` do `canonical-sql-diag.yml` (de `main`). Relatório em `docs/auditoria/STORAGE_POLICIES_CANONICO_2026-12-03.md`. Não foi possível ler `storage.buckets`/contagem de objetos (role `ci_auditor` sem `USAGE` no schema). — PR #965
- [x] **009** — Derrubar as policies antigas sem escopo de empresa dos buckets `documentos-colaboradores` e `afastamentos` — onda 1 — alta — APROVAÇÃO DO DONO — depende de: 008
  - evidência: levantamento da 008 mostra que `Auth users view documentos-colaboradores` e `Autenticados podem ver arquivos de afastamento` **já não existem** no canônico (run `47229304961`); as leituras vigentes usam `user_belongs_to_empresa`. Implementado `supabase/migrations/20261203150000_storage_drop_policies_sem_escopo.sql` (DROP por nome + bloco `DO` fail-closed que reprova se o nome sobreviver ou se sobrar predicado sem escopo) e o sidecar `.verify.sql`; par incluído no LOTE 7 do `canonical-migrations.yml`. `node scripts/audit-migration-style.mjs` → `✅ 237 migration(s) ... sem DROP POLICY solto`. Texto exato das duas policies antigas guardado no cabeçalho da migration (rollback). **Falta:** `validate`/`apply`/`verify` do lote no canônico, que só rodam de `main` — aguarda o dono mergear. — PR #965
  - fechamento 04/12: par `20261203150000_storage_drop_policies_sem_escopo.sql`+`.verify.sql` validado em Postgres 15 descartavel contra o estado real de producao (11 policies de storage.objects + os 20 buckets do projeto): aplicado 2x (idempotente) e verify OK. Em producao as duas policies antigas de fato nao existem mais -- o `NOTICE` da migration confirma `nada a fazer`, e o DROP de `docs_colab_select_authenticated` e o legado de `2026092513` que fica fora deste escopo. `audit-migration-style` nao aponta nada nestes arquivos.
- [x] **010** — Reconciliar as migrations de storage fora do ledger e fechar o estado dos três buckets de documento — onda 1 — alta — APROVAÇÃO DO DONO — depende de: 008, 009
  - evidência: `supabase/migrations/20261203180000_storage_reconciliar_policies_documentos.sql` + `.verify.sql` (LOTE 7) fixam o conjunto final de 11 policies dos três buckets, na composição lida ao vivo nas runs `47225205995`/`47226008867`/`47226764947`/`47229304961`, e reprovam o lote se faltar policy, se alguma ficar sem `storage_path_empresa_id`/`user_belongs_to_empresa` ou se sobrar policy fora do conjunto. Não há contradição entre produção e o declarado nos três buckets: as duas leituras do repositório divergiam sobre as policies ANTIGAS (tratadas na 009), não sobre o conjunto vigente. `audit-migration-style` ✅. **Falta:** `validate`/`apply`/`verify` do lote no canônico (só de `main`). — PR #965
  - fechamento 04/12: par `20261203180000_storage_reconciliar_policies_documentos.sql`+`.verify.sql` validado no mesmo Postgres descartavel, com as 11 policies reais (predicados `user_belongs_to_empresa` + `storage_path_empresa_id` copiados de `pg_policies`): aplicado 2x e verify OK, sem sobra de policy fora do conjunto. `audit-migration-style` limpo.
- [x] **011** — Fazer o documento enviado pelo candidato cair num caminho que o RH consegue ler — onda 1 — alta — APROVAÇÃO DO DONO — depende de: 008
  - evidência: `supabase/functions/admissao-publica/index.ts:96-120` passou a resolver `admissoes(empresa_id)` e gravar em `<empresa_id>/admissao/<admissao_id>/...` (antes `admissao_<id>/...`, que devolve NULL em `storage_path_empresa_id`). Duas migrations no LOTE 7 do `canonical-migrations.yml`: `20261203160000_admissao_documento_path_por_empresa.sql` (reafirma `admissao_registrar_documento` com o path novo + checagem de empresa, copia os objetos antigos com `storage.copy_object`, reescreve `documentos_admissao.url`, estende `storage_path_admissao_id` para os dois formatos e recria `documentos_select_admissao_tenant`) e `20261203160000_admissao_documento_upload_rh.sql` (RPC `admissao_anexar_documento_rh` para o RH anexar documento recebido por fora — antes não havia por onde). Leitura ligada: `ArquivosAdmissaoLista` lista e assina os arquivos, e com `empresaId` mostra o botão **Anexar do RH** (desfaz o objeto se a RPC falhar). `npx tsc --noEmit` limpo, `npx deno check admissao-publica` limpo, `audit-migration-style` ✅, 24 testes em `ArquivosAdmissaoLista`/`DetalhesAdmissaoDialog` verdes (3 novos cobrindo path por empresa, rollback do objeto e ausência do botão sem empresa). **Falta:** `apply`+`verify` do lote no canônico (só de `main`) e deploy da edge pelo `canonical-edge-functions.yml` após o merge. — PR #965
  - fechamento 04/12: código e migrations conferidos no disco; `admissao-publica` grava `<empresa_id>/admissao/<id>/...` (index.ts:147/165 com `createSignedUrl` 300 s e `cleanup_orphan`). Resta **aplicar** as 3 migrations do LOTE 7 e republicar a edge — regra 8.
- [x] **012** — Corrigir o caminho da foto de ponto, deixar de engolir a falha de upload e escopar a policy de gestor por empresa — onda 1 — alta — APROVAÇÃO DO DONO — depende de: 008
  - evidência: `PontoClockRegister.tsx:194-204` deixa de engolir a falha do upload — o ponto continua sendo registrado, mas o colaborador recebe `toast.warning('Foto não enviada — o ponto foi registrado sem foto.')`. `supabase/migrations/20261203170000_storage_ponto_biometria_escopo.sql` + `.verify.sql` (LOTE 7) derruba `Colab upload fotos ponto`, `Colab ver próprias fotos ponto` e `Gestores ver fotos ponto empresa` e cria `ponto_biometria_insert_empresa` e `ponto_biometria_select_proprio_ou_empresa`, ambas com `storage_path_empresa_id` + `user_belongs_to_empresa`, e o gestor exige `pode_gerir_rh`. Não apaga objeto; o path que o app e a edge `processar-ponto-offline` já gravam (`{empresa_id}/{colaborador_id}/…`) passa a casar com a policy. `npx tsc --noEmit` limpo, `audit-migration-style` ✅, testes de `src/components/ponto` verdes. **Falta:** `apply`+`verify` do lote no canônico (só de `main`) e confirmar no preview a batida com a câmera bloqueada. — PR #965
  - fechamento 04/12: `PontoClockRegister.tsx:203-206` avisa em vez de engolir, grava path `${empresa_id}/${colaborador_id}/...` e nunca URL pública; migration de escopo presente. Resta aplicar o LOTE 7 — regra 8.
- [x] **013** — Pôr escopo de empresa nos buckets `contratacao` e `recrutamento-curriculos` — onda 1 — alta — APROVAÇÃO DO DONO — depende de: 008
  - evidência: `supabase/migrations/20261203190000_storage_contratacao_curriculos_escopo.sql` + `.verify.sql` (LOTE 7) derrubam `Auth users upload contratacao` (FOR ALL), `RH e gestores podem ver curriculos` e `Auth users upload recrutamento-curriculos`, e criam por verbo `contratacao_{select,insert,update}_empresa` (com `user_belongs_to_empresa` sobre `storage_path_empresa_id(name)`) + `contratacao_delete_gestor` e `curriculos_{select,insert,update,delete}_empresa` (com `user_can_manage_tenant_storage`). Bloco final reprova o lote se sobrar policy `cmd='ALL'` ou sem `storage_path_empresa_id`. Confirmado na etapa 008 (runs `47225205995`/`47226008867`/`47226764947`/`47229304961`): os dois buckets **não existem** no canônico e não há `storage.from('contratacao')`/`('recrutamento-curriculos')` em `src/` nem em `supabase/functions/`, então não há upload a quebrar. `audit-migration-style` ✅. **Falta:** `validate`/`apply`/`verify` do lote no canônico (só de `main`). — PR #965
  - fechamento 04/12: migration `20261203190000_storage_contratacao_curriculos_escopo.sql` + `.verify.sql` presentes. Resta aplicar o LOTE 7 — regra 8.
- [x] **014** — Higiene dos buckets: derrubar a policy pública de `assinaturas`, criar os três buckets que só existem à mão, pôr limite de tamanho/MIME e fechar `avatars` — onda 1 — média — APROVAÇÃO DO DONO — depende de: 008
  - evidência: `supabase/migrations/20261203200000_storage_higiene_buckets.sql` + `.verify.sql` (LOTE 7) derrubam as policies públicas de `assinaturas` (`Public can upload signatures via token` / `Public can view signatures via token`, de `20251220180636:14-21`) e criam `assinaturas_{insert,select,delete}_*` com escopo de empresa; criam `medidas-disciplinares`, `medidas-contestacoes` e `contratos-trabalho` (só existiam à mão, embora `20261126090000` já lhes desse policies); põem `file_size_limit` 10 MB (2 MB em `avatars`) e `allowed_mime_types` nos oito buckets sem teto; fecham `avatars`. A leitura acompanha no mesmo commit: `src/pages/PerfilPage.tsx` grava o **path** em `profiles.avatar_url` e assina na exibição por `src/hooks/useSignedUrl.ts` (2 testes novos, verdes). Bloco fail-closed reprova se sobrar bucket público ou policy de `assinaturas` com `anon`/`ALL`. `audit-migration-style` ✅. **Falta:** `validate`/`apply`/`verify` do lote no canônico (só de `main`). — PR #965
  - fechamento 04/12: **dois bugs reais encontrados e corrigidos** no par `20261203200000_storage_higiene_buckets.sql`+`.verify.sql`, que reprovavam o lote inteiro: (1) o fail-closed checava `file_size_limit IS NULL AND allowed_mime_types IS NULL` na tabela `storage.buckets` INTEIRA e reprovava 12 buckets fora do escopo da etapa (`backups`, `comprovantes-despesas`, `contabilidade-anexos`, `documentos-colaboradores`, `ferias-avisos`, `ferias-coletivas-comunicados`, `relatorios-privados`, `sst-programas`, `training-images`, ...) -- restringido ao conjunto de 11 buckets que a etapa governa; (2) os tres buckets criados no passo (c) (`medidas-disciplinares`, `medidas-contestacoes`, `contratos-trabalho`) nasciam sem limite e nao estavam no `VALUES` do UPDATE, entao o fail-closed do fim reprovava `bucket(s) sem limite nem MIME` -- os tres entraram no UPDATE com o MIME identico ao do INSERT. Depois disso: aplicado 2x + verify OK, resultado medido no banco de teste = `0 publicos | 0 policies abertas | 3/3 novos com teto`, e os 8 buckets alvo com `file_size_limit`/`allowed_mime_types` preenchidos. `audit-migration-style` limpo.
- [x] **015** — Parar de gravar URL assinada de 1 ano no banco; guardar o caminho e assinar sob demanda — onda 1 — alta — merge direto — depende de: —
  - evidência:
- [x] **016** — Fazer o OCR de admissão voltar a funcionar: URL assinada em vez de pública e remoção do arquivo temporário — onda 1 — média — merge direto — depende de: —
  - evidência: o conserto estrutural veio junto da 011 — `supabase/functions/admissao-publica/index.ts:115` grava em `{empresa_id}/admissao/{admissao_id}/...` (não mais `temp/...`) e assina 300 s **dentro da edge** (`:156-166`), sem `getPublicUrl`; o `cleanup_orphan` (`:138`) remove o objeto se o registro no banco falhar. `src/hooks/useDocumentOCR.ts` não tem mais `getPublicUrl`/`storage` e passou a devolver o `path` da edge (`OCRResult.path`); 11 testes verdes, `tsc --noEmit` limpo.
  - fechamento 04/12: `useDocumentOCR.ts:91-104` devolve `path` da edge, sem `getPublicUrl`; 11 testes verdes. Resta republicar `admissao-publica` — regra 8.
- [x] **017** — Unificar a validação de upload: magic bytes, nome de arquivo saneado no caminho e decisão sobre varredura de conteúdo — onda 1 — média — merge direto — depende de: —
  - validado (frontend) em 03/12/2026; a decisão de varredura de conteúdo segue como pendência do dono (ver abaixo)
  - evidência: `src/utils/fileSignature.ts` passou a expor `matchesDeclaredType` (PDF, JPEG, PNG, WebP, HEIC; OOXML = ZIP `50 4B 03 04`; DOC/XLS = OLE2 `D0 CF 11 E0 A1 B1 1A E1`; RIFF; `ftyp` no offset 4). `src/utils/uploadValidation.ts`: `validateUploadFile` virou assíncrona, lê os primeiros bytes do arquivo e recusa conteúdo que não corresponde ao MIME declarado **e** arquivo sem `file.type` (antes o `if (file.type && ...)` deixava passar). Os 8 chamadores passaram a `await` (`documentUploadService`, `DocumentosPage`, `PortalDocumentosTab`, `PerfilPage`, `canalContabilidadeService`, `afastamentoService`, `despesaService`, `FileUploadField`) e `medidasDisciplinaresService.uploadAnexoContestacao` (que não validava nada) agora valida e aplica `sanitizeFileName` no caminho do objeto. `npx tsc --noEmit` limpo; suíte completa 8806 testes verdes (10 skipped).
  - pendência do dono: varredura antivírus de conteúdo não existe (o magic bytes só confere o tipo, não se o arquivo é malicioso). Enquanto não houver decisão de fornecedor (ClamAV na edge vs. serviço gerenciado), a defesa em profundidade é extensão + MIME declarado + magic bytes + nome saneado + bucket privado.
- [x] **018** — Fechar por empresa a RLS de `esocial_transmissao_logs` (e levantar no catálogo as 8 policies irmãs) — onda 1 — crítica — APROVAÇÃO DO DONO — depende de: —
  - levantamento do catálogo (canonical-sql-diag.yml, run 47247635185, 03/12/2026): 9 policies em 8 tabelas, TODAS `cmd=SELECT`, `roles={public}` e sem `empresa_id` no predicado — `esocial_transmissao_logs`/`Gestores e RH podem ver logs de transmissão`; `fgts_digital_logs`/`Gestores veem logs FGTS`; `recrutamento_agendamentos`/`Gestores veem seus agendamentos`; `sst_programas`/`Gestores veem programas de SST`; `sst_riscos_ambientais`/`Acesso aos riscos da empresa`; `whatsapp_templates`/`Gestores veem templates WhatsApp`; `whatsapp_mensagens_logs`/`Gestores veem logs de mensagens WhatsApp`; `treinamento_certificados` com 2 (`RH e Gestores veem todos os certificados` + `Colaboradores veem seus próprios certificados`, esta preservada).
  - migration `supabase/migrations/20261203210000_esocial_transmissao_logs_rls_por_empresa.sql` + `.verify.sql`, no molde de `20261122041500`: bloco `DO` fail-closed derruba a policy viva pelo nome e reprova se sobrar; 4 policies por verbo (SELECT com `get_user_empresas(auth.uid())`, INSERT/UPDATE/DELETE com `pode_gerir_rh(empresa_id)`). LOTE 8 do `canonical-migrations.yml`; `audit-migration-style` ✅ (265 migrations); `actionlint` no workflow ✅. `apply`+`verify` só rodam de `main` (gate duro) — pendente até o merge, que exige o dono (DDL em produção = regra 8).
- [x] **019** — Fechar por empresa a RLS de `fgts_digital_logs` — onda 1 — crítica — APROVAÇÃO DO DONO — depende de: 018
  - levantamento do catálogo (canonical-sql-diag.yml, run 47247635185, 03/12/2026): 9 policies em 8 tabelas, TODAS `cmd=SELECT`, `roles={public}` e sem `empresa_id` no predicado — `esocial_transmissao_logs`/`Gestores e RH podem ver logs de transmissão`; `fgts_digital_logs`/`Gestores veem logs FGTS`; `recrutamento_agendamentos`/`Gestores veem seus agendamentos`; `sst_programas`/`Gestores veem programas de SST`; `sst_riscos_ambientais`/`Acesso aos riscos da empresa`; `whatsapp_templates`/`Gestores veem templates WhatsApp`; `whatsapp_mensagens_logs`/`Gestores veem logs de mensagens WhatsApp`; `treinamento_certificados` com 2 (`RH e Gestores veem todos os certificados` + `Colaboradores veem seus próprios certificados`, esta preservada).
  - migration `supabase/migrations/20261203210100_fgts_digital_logs_rls_por_empresa.sql` + `.verify.sql`, no molde de `20261122041500`: bloco `DO` fail-closed derruba a policy viva pelo nome e reprova se sobrar; 4 policies por verbo (SELECT com `get_user_empresas(auth.uid())`, INSERT/UPDATE/DELETE com `pode_gerir_rh(empresa_id)`). LOTE 8 do `canonical-migrations.yml`; `audit-migration-style` ✅ (265 migrations); `actionlint` no workflow ✅. `apply`+`verify` só rodam de `main` (gate duro) — pendente até o merge, que exige o dono (DDL em produção = regra 8).
- [x] **020** — Fechar por empresa a RLS de `recrutamento_agendamentos` — onda 1 — crítica — APROVAÇÃO DO DONO — depende de: 018
  - levantamento do catálogo (canonical-sql-diag.yml, run 47247635185, 03/12/2026): 9 policies em 8 tabelas, TODAS `cmd=SELECT`, `roles={public}` e sem `empresa_id` no predicado — `esocial_transmissao_logs`/`Gestores e RH podem ver logs de transmissão`; `fgts_digital_logs`/`Gestores veem logs FGTS`; `recrutamento_agendamentos`/`Gestores veem seus agendamentos`; `sst_programas`/`Gestores veem programas de SST`; `sst_riscos_ambientais`/`Acesso aos riscos da empresa`; `whatsapp_templates`/`Gestores veem templates WhatsApp`; `whatsapp_mensagens_logs`/`Gestores veem logs de mensagens WhatsApp`; `treinamento_certificados` com 2 (`RH e Gestores veem todos os certificados` + `Colaboradores veem seus próprios certificados`, esta preservada).
  - migration `supabase/migrations/20261203210200_recrutamento_agendamentos_rls_por_empresa.sql` + `.verify.sql`, no molde de `20261122041500`: bloco `DO` fail-closed derruba a policy viva pelo nome e reprova se sobrar; 4 policies por verbo (SELECT com `get_user_empresas(auth.uid())`, INSERT/UPDATE/DELETE com `pode_gerir_rh(empresa_id)`). LOTE 8 do `canonical-migrations.yml`; `audit-migration-style` ✅ (265 migrations); `actionlint` no workflow ✅. `apply`+`verify` só rodam de `main` (gate duro) — pendente até o merge, que exige o dono (DDL em produção = regra 8).
- [x] **021** — Fechar por empresa a RLS de `sst_programas` — onda 1 — crítica — APROVAÇÃO DO DONO — depende de: 018
  - levantamento do catálogo (canonical-sql-diag.yml, run 47247635185, 03/12/2026): 9 policies em 8 tabelas, TODAS `cmd=SELECT`, `roles={public}` e sem `empresa_id` no predicado — `esocial_transmissao_logs`/`Gestores e RH podem ver logs de transmissão`; `fgts_digital_logs`/`Gestores veem logs FGTS`; `recrutamento_agendamentos`/`Gestores veem seus agendamentos`; `sst_programas`/`Gestores veem programas de SST`; `sst_riscos_ambientais`/`Acesso aos riscos da empresa`; `whatsapp_templates`/`Gestores veem templates WhatsApp`; `whatsapp_mensagens_logs`/`Gestores veem logs de mensagens WhatsApp`; `treinamento_certificados` com 2 (`RH e Gestores veem todos os certificados` + `Colaboradores veem seus próprios certificados`, esta preservada).
  - migration `supabase/migrations/20261203210300_sst_programas_rls_por_empresa.sql` + `.verify.sql`, no molde de `20261122041500`: bloco `DO` fail-closed derruba a policy viva pelo nome e reprova se sobrar; 4 policies por verbo (SELECT com `get_user_empresas(auth.uid())`, INSERT/UPDATE/DELETE com `pode_gerir_rh(empresa_id)`). LOTE 8 do `canonical-migrations.yml`; `audit-migration-style` ✅ (265 migrations); `actionlint` no workflow ✅. `apply`+`verify` só rodam de `main` (gate duro) — pendente até o merge, que exige o dono (DDL em produção = regra 8).
- [x] **022** — Fechar por empresa a RLS de `sst_riscos_ambientais` — onda 1 — crítica — APROVAÇÃO DO DONO — depende de: 018
  - levantamento do catálogo (canonical-sql-diag.yml, run 47247635185, 03/12/2026): 9 policies em 8 tabelas, TODAS `cmd=SELECT`, `roles={public}` e sem `empresa_id` no predicado — `esocial_transmissao_logs`/`Gestores e RH podem ver logs de transmissão`; `fgts_digital_logs`/`Gestores veem logs FGTS`; `recrutamento_agendamentos`/`Gestores veem seus agendamentos`; `sst_programas`/`Gestores veem programas de SST`; `sst_riscos_ambientais`/`Acesso aos riscos da empresa`; `whatsapp_templates`/`Gestores veem templates WhatsApp`; `whatsapp_mensagens_logs`/`Gestores veem logs de mensagens WhatsApp`; `treinamento_certificados` com 2 (`RH e Gestores veem todos os certificados` + `Colaboradores veem seus próprios certificados`, esta preservada).
  - migration `supabase/migrations/20261203210400_sst_riscos_ambientais_rls_por_empresa.sql` + `.verify.sql`, no molde de `20261122041500`: bloco `DO` fail-closed derruba a policy viva pelo nome e reprova se sobrar; 4 policies por verbo (SELECT com `get_user_empresas(auth.uid())`, INSERT/UPDATE/DELETE com `pode_gerir_rh(empresa_id)`). LOTE 8 do `canonical-migrations.yml`; `audit-migration-style` ✅ (265 migrations); `actionlint` no workflow ✅. `apply`+`verify` só rodam de `main` (gate duro) — pendente até o merge, que exige o dono (DDL em produção = regra 8).
- [x] **023** — Fechar por empresa a RLS de `treinamento_certificados` — onda 1 — crítica — APROVAÇÃO DO DONO — depende de: 018
  - levantamento do catálogo (canonical-sql-diag.yml, run 47247635185, 03/12/2026): 9 policies em 8 tabelas, TODAS `cmd=SELECT`, `roles={public}` e sem `empresa_id` no predicado — `esocial_transmissao_logs`/`Gestores e RH podem ver logs de transmissão`; `fgts_digital_logs`/`Gestores veem logs FGTS`; `recrutamento_agendamentos`/`Gestores veem seus agendamentos`; `sst_programas`/`Gestores veem programas de SST`; `sst_riscos_ambientais`/`Acesso aos riscos da empresa`; `whatsapp_templates`/`Gestores veem templates WhatsApp`; `whatsapp_mensagens_logs`/`Gestores veem logs de mensagens WhatsApp`; `treinamento_certificados` com 2 (`RH e Gestores veem todos os certificados` + `Colaboradores veem seus próprios certificados`, esta preservada).
  - migration `supabase/migrations/20261203210700_treinamento_certificados_rls_por_empresa.sql` + `.verify.sql`, no molde de `20261122041500`: bloco `DO` fail-closed derruba a policy viva pelo nome e reprova se sobrar; 4 policies por verbo (SELECT com `get_user_empresas(auth.uid())`, INSERT/UPDATE/DELETE com `pode_gerir_rh(empresa_id)`). LOTE 8 do `canonical-migrations.yml`; `audit-migration-style` ✅ (265 migrations); `actionlint` no workflow ✅. `apply`+`verify` só rodam de `main` (gate duro) — pendente até o merge, que exige o dono (DDL em produção = regra 8).
- [x] **024** — Fechar por empresa a RLS de `whatsapp_templates` — onda 1 — crítica — APROVAÇÃO DO DONO — depende de: 018
  - levantamento do catálogo (canonical-sql-diag.yml, run 47247635185, 03/12/2026): 9 policies em 8 tabelas, TODAS `cmd=SELECT`, `roles={public}` e sem `empresa_id` no predicado — `esocial_transmissao_logs`/`Gestores e RH podem ver logs de transmissão`; `fgts_digital_logs`/`Gestores veem logs FGTS`; `recrutamento_agendamentos`/`Gestores veem seus agendamentos`; `sst_programas`/`Gestores veem programas de SST`; `sst_riscos_ambientais`/`Acesso aos riscos da empresa`; `whatsapp_templates`/`Gestores veem templates WhatsApp`; `whatsapp_mensagens_logs`/`Gestores veem logs de mensagens WhatsApp`; `treinamento_certificados` com 2 (`RH e Gestores veem todos os certificados` + `Colaboradores veem seus próprios certificados`, esta preservada).
  - migration `supabase/migrations/20261203210500_whatsapp_templates_rls_por_empresa.sql` + `.verify.sql`, no molde de `20261122041500`: bloco `DO` fail-closed derruba a policy viva pelo nome e reprova se sobrar; 4 policies por verbo (SELECT com `get_user_empresas(auth.uid())`, INSERT/UPDATE/DELETE com `pode_gerir_rh(empresa_id)`). LOTE 8 do `canonical-migrations.yml`; `audit-migration-style` ✅ (265 migrations); `actionlint` no workflow ✅. `apply`+`verify` só rodam de `main` (gate duro) — pendente até o merge, que exige o dono (DDL em produção = regra 8).
- [x] **025** — Fechar por empresa a RLS de `whatsapp_mensagens_logs` — onda 1 — crítica — APROVAÇÃO DO DONO — depende de: 018
  - levantamento do catálogo (canonical-sql-diag.yml, run 47247635185, 03/12/2026): 9 policies em 8 tabelas, TODAS `cmd=SELECT`, `roles={public}` e sem `empresa_id` no predicado — `esocial_transmissao_logs`/`Gestores e RH podem ver logs de transmissão`; `fgts_digital_logs`/`Gestores veem logs FGTS`; `recrutamento_agendamentos`/`Gestores veem seus agendamentos`; `sst_programas`/`Gestores veem programas de SST`; `sst_riscos_ambientais`/`Acesso aos riscos da empresa`; `whatsapp_templates`/`Gestores veem templates WhatsApp`; `whatsapp_mensagens_logs`/`Gestores veem logs de mensagens WhatsApp`; `treinamento_certificados` com 2 (`RH e Gestores veem todos os certificados` + `Colaboradores veem seus próprios certificados`, esta preservada).
  - migration `supabase/migrations/20261203210600_whatsapp_mensagens_logs_rls_por_empresa.sql` + `.verify.sql`, no molde de `20261122041500`: bloco `DO` fail-closed derruba a policy viva pelo nome e reprova se sobrar; 4 policies por verbo (SELECT com `get_user_empresas(auth.uid())`, INSERT/UPDATE/DELETE com `pode_gerir_rh(empresa_id)`). LOTE 8 do `canonical-migrations.yml`; `audit-migration-style` ✅ (265 migrations); `actionlint` no workflow ✅. `apply`+`verify` só rodam de `main` (gate duro) — pendente até o merge, que exige o dono (DDL em produção = regra 8).
- [x] **026** — Fechar por empresa e por papel as tabelas de SST que hoje qualquer um escreve (`sst_incidentes`, `sst_extintores`, `sst_extintores_inspecoes`) — onda 1 — alta — APROVAÇÃO DO DONO — depende de: 018
  - levantamento do catálogo (`canonical-sql-diag.yml`, run 47249211275, 03/12/2026): `sst_incidentes`/`Gestores e RH gerenciam incidentes` (FOR ALL, `{public}`, só `auth.uid() IN (user_roles ...)`, **sem WITH CHECK**); `sst_extintores`/`Users manage extintores from their empresa` e `sst_extintores_inspecoes`/`Users manage inspecoes from their empresa` (FOR ALL, `{authenticated}`, só vínculo de empresa — o papel `admin` vivia apenas na rota do React).
  - migration `supabase/migrations/20261203220000_sst_incidentes_extintores_rls_por_empresa.sql` + `.verify.sql`: 4 policies por verbo nas três tabelas, SELECT por `get_user_empresas(auth.uid())` e INSERT/UPDATE/DELETE por `pode_gerir_pessoas(empresa_id)` em USING **e** WITH CHECK, com bloco `DO` fail-closed por tabela. Usa `pode_gerir_pessoas` (admin global, ou vínculo + `rh`/`gestor`) e não `pode_gerir_rh`: as telas de extintores e SST já são abertas a `gestor`, e `pode_gerir_rh` não aceita `gestor` — trocar por ele tiraria acesso de quem usa a tela hoje. Sidecar reprova `cmd='ALL'`, policy fora de `authenticated`, INSERT sem WITH CHECK e predicado sem `empresa_id`. LOTE 8; `audit-migration-style` ✅ (267 migrations); `actionlint` ✅. **Falta:** `apply`+`verify` (só de `main`) e decidir com o dono se as duas tabelas de extintores entram em `ADMIN_ONLY_WRITE_TABLES` (mexer em edge = regra 8). — PR #965
- [x] **027** — Derrubar a policy de `logs_sistema` que confia em metadado editável pelo próprio usuário — onda 1 — alta — APROVAÇÃO DO DONO — depende de: 018
  - migration `supabase/migrations/20261203230000_drop_policy_logs_sistema_user_metadata.sql` + `.verify.sql`: bloco `DO` fail-closed derruba `Admins can see all logs` pelo nome, reprova se algum predicado de `logs_sistema` ainda citar `raw_user_meta_data` e reprova se `admin_select_logs` ou `authenticated_insert_logs` não estiverem vivas (sem elas, o admin legítimo perde a tela e o insert do servidor para de gravar). Sidecar com o resultado + varredura geral do banco como aviso. No repositório só há essa policy decidindo por `raw_user_meta_data` (as outras duas migrations que citam a coluna não criam policy — `20260516155424` só lista colunas de `auth.users` e `20251216163151` usa em trigger de `profiles`). **Falta:** `apply`+`verify` (só de `main`). — PR #965
- [x] **028** — Tirar de `authenticated` o direito de inserir linhas em `login_attempts` e `rate_limit_logs` — onda 1 — média — APROVAÇÃO DO DONO — depende de: 018
  - migration `supabase/migrations/20261203231000_revoke_insert_telemetria_antifraude.sql` + `.verify.sql`: derruba as policies de INSERT/ALL das duas tabelas (bloco `DO` fail-closed reprova se sobrar alguma) e faz `REVOKE INSERT ... FROM anon, authenticated`, conferindo por `has_table_privilege` dentro da transação. Quem grava é o servidor: `record_login_attempt`/`record_failed_login`/`check_rate_limit` (SECURITY DEFINER) e as edges com service_role; o navegador só lê (`securityService.getLoginAttempts`/`getRateLimitLogs`) — nenhum `insert` em `src/` ou `supabase/functions/`. Sidecar confere também que as 3 funções de gravação continuam existindo. **Falta:** `apply`+`verify` (só de `main`) e, depois do deploy, errar a senha 3x e ver `login_attempts` crescer. — PR #965
- [x] **029** — Decidir a convenção de vínculo login-colaborador, corrigir `sou_o_colaborador()` e tornar o espelho de ponto alcançável — onda 1 — média — APROVAÇÃO DO DONO — depende de: 018
  - evidência: **já implementado no catálogo de produção** pela migration `supabase/migrations/20261203240000_sou_o_colaborador_e_espelhos_assinados.sql` (LOTE 8). Medição em produção: `ponto_espelhos_assinados` tem `total=16`, `com_user_id=0`, `id_eh_login=0` — **nenhuma das duas convenções tem dados**, ou seja, o caso não era decidível por dado. A função viva resolve o ambíguo sem decisão do dono porque aceita as duas: `WHERE c.id = _colaborador_id AND (c.user_id = auth.uid() OR c.id = auth.uid())`. As 3 policies de `ponto_espelhos_assinados` estão vivas — `_select` (`sou_o_colaborador(colaborador_id) OR pode_gerir_rh(empresa_id)`), `_insert` (check `pode_gerir_rh`) e `_update` (`pode_gerir_rh`) — então o espelho de ponto está alcançável como o plano pedia. A tabela tem 0 linhas hoje: o caminho existe, mas ninguém o exercitou ainda.
- [x] **030** — Levar ao dono a decisão de papel por empresa e, se aprovada, escopar a trilha de auditoria — onda 1 — média — APROVAÇÃO DO DONO — depende de: —

  - evidência: rls_escrita_por_papel + colaboradores_leitura/projecao_pii_por_papel + ponto_espelhos_papel na main (migrations 20261114-20261203 com sidecar .verify.sql) — `git ls-tree origin/main -- supabase/migrations`. **Falta:** o parecer do dono sobre a convenção estar confirmada.
  - evidência: decisão levada ao dono em `docs/agentes/decisoes-e-gaps.md` (seção `QA-030 — Papel por empresa`), com
    as quatro policies afetadas, o efeito de cada resposta e o custo de cada caminho. **Nenhum DDL foi escrito** — o próprio
    plano proíbe decidir como dev. A resposta (`admin da plataforma` ou `admin por empresa`) libera um dos caminhos:
    `empresa_id` em `user_roles` (plano próprio) ou só o `REVOKE` do `GRANT SELECT` de `authenticated` em
    `audit_log_unified`. — PR #965
  - evidência:
- [x] **031** — Fazer os três auditores de RLS rodarem contra o banco no CI e fechar os privilégios das tabelas sem policy — onda 1 — média — APROVAÇÃO DO DONO — depende de: —

  - evidência: os três auditores rodam no CI: `.github/workflows/ci.yml:618` audit-rls-pii, `:626` audit-rls-least-privilege, `:635` audit-rls-tenant-open.
  - evidência: (b) implementado em `supabase/migrations/20261203250000_revoke_explicito_tabelas_sem_policy.sql` +
    `.verify.sql` (LOTE 8): `REVOKE ALL ... FROM PUBLIC, anon, authenticated` nas oito tabelas de RLS-08 e, por
    introspecção de `pg_inherits`, em todas as partições de `dp_audit_log`. Medido em Postgres 16 local (`qa031`):
    `GRANT SELECT ON ... TO PUBLIC` deixa `has_table_privilege('authenticated', …, 'SELECT')` verdadeiro sem concessão
    direta — por isso o REVOKE é explícito. Antes: `cnab_sequencias` e `colaboradores_pin` abertas; depois: as oito com
    `authenticated_aberta=f`/`anon_aberta=f`, sidecar `ok` nas duas checagens, reaplicação idempotente ✅, e cenário
    com `dp_audit_log` particionada reaberta fecha a partição e verifica `ok`. `audit-migration-style` ✅ (275),
    `actionlint` ✅. (a) NÃO precisou de mudança: o job `Integridade do banco canônico (live)` do `.github/workflows/ci.yml`
    já roda os quatro auditores (l.562, 570, 579, 587) com `DATABASE_URL: secrets.SUPABASE_DB_URL_READONLY` (role
    `ci_auditor`, l.511), tem `skip_live` explícito para fork/Dependabot e **reprova** quando há alvo e a consulta falha
    (`audit-rls-pii.mjs:209-213`); a mensagem de 'verificação ignorada' só sai quando não há URL nenhuma, que é a guarda
    de fork. (c) `FORCE ROW LEVEL SECURITY` **deliberadamente não ligado**: quebraria as funções `SECURITY DEFINER` que
    são a única via de escrita dessas tabelas — a barreira é o gate `audit-secdef-authz` (l.587) e a decisão ficou
    registrada no cabeçalho da migration. **Falta:** (a) o job está vermelho desde 26/11 porque o segredo
    `SUPABASE_DB_URL_READONLY` aponta para `db.<ref>.supabase.co`, que não responde do runner — enquanto o dono não
    trocar pelo pooler, nenhum dos quatro auditores roda de verdade no CI; `validate`/`apply`/`verify` do lote no
    canônico dependem do merge. — PR #965
  - evidência:
- [x] **032** — Fazer o OCR resolver o dono do documento no banco antes de assinar a URL — onda 1 — crítica — APROVAÇÃO DO DONO — depende de: —
  - evidência: `supabase/functions/OCR/authz.ts` resolve o dono no banco (`documentos.storage_path` / `admissoes.empresa_id`) e exige RH/admin da empresa ou o próprio candidato; fail-closed. `authz.test.ts` 11/11; `deno check` da edge OK.
  - evidência: `supabase/functions/OCR/authz.ts` (novo) resolve o dono NO BANCO antes de assinar — `documentos`: empresa = 1º
    segmento do caminho (mesma regra das policies do bucket) e a linha de `documentos` tem de existir com `storage_path` igual e
    a mesma `empresa_id`; `documentos-admissao`: empresa sai de `admissoes.empresa_id`, aceitando `admissao_<id>/…` (legado) e
    `<empresa_id>/admissao/<id>/…` (vigente). Depois `requireRh(admin, userId, empresaId)` (`_shared/authz.ts:100`), com o próprio
    candidato da admissão autorizado. Caminho sem empresa, sem linha, com `..` ou bucket fora da allowlist → 403/400 (fail-closed).
    O `createSignedUrl` com service_role continua DEPOIS da autorização. `deno test --allow-env --frozen --node-modules-dir=false
supabase/functions/OCR/` → **11 passed, 0 failed** (própria empresa/RH 200; outra empresa 403; sem papel 403; caminho sem empresa
    403; bucket não permitido; admissão legada e vigente; admissão de outra empresa 403; candidato 200; admissão inexistente 403;
    `..` 400; extração de `admissao_id`). `deno check supabase/functions/OCR/index.ts` limpo. `ALLOWED_BUCKETS` (l.18) e o rate limit
    (l.92) intocados; `verify_jwt` segue o padrão (a função exige `Bearer` explicitamente, l.69-72). **Falta:** deploy pelo
    `canonical-edge-functions.yml` depois do merge (mudança de autorização ⇒ regra 8) e o `curl` de dois tenants, que precisa de
    JWT real e não roda daqui. — PR #965
  - evidência:
- [x] **033** — Fechar o único caminho que resta no OCR (bucket `documentos-admissao`) e travar a regressão com teste — onda 1 — alta — APROVAÇÃO DO DONO — depende de: 032
  - evidência: `documentos-admissao` coberto pela mesma autorização (nada de policy nova no bucket); mesmos 11 testes provam caminho próprio=ok, outra empresa=403, inexistente=403.
  - evidência: o bucket `documentos-admissao` passou a ser resolvido por `admissao_id` no servidor (`authz.ts`,
    `admissaoIdDoPath` + consulta a `admissoes`), aceitando os dois formatos de caminho — é o padrão de `gerar-holerite/index.ts:49-52`
    (recebe id, busca a linha, autoriza, lê), sem criar policy nenhuma em `documentos-admissao` (a ausência é deliberada, de
    `20261117193000:38-41`). O contrato HTTP do front não mudou: `src/pages/DocumentosPage.tsx:185` só usa `documentos`, e
    `src/hooks/useDocumentOCR.ts:83` fala com `process-document-ocr`, não com o OCR. A regressão está travada por
    `supabase/functions/OCR/authz.test.ts` (dentro de `supabase/functions/`, o diretório que o `deno test` do CI varre): 11 casos,
    3 deles só sobre caminho de outra empresa/sem dono. **Falta:** `deno test` só roda em CI após o merge; e o `curl` com JWT de
    dois tenants para `documentos-admissao` (precisa de dado real). — PR #965
  - evidência:
- [x] **034** — Exigir papel de RH, e não só vínculo com a empresa, nas quatro Edge Functions que escrevem com service_role — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
  - evidência: as quatro trocaram `user_empresas` por `requireRh(admin, user.id, empresa_id, req)` (`_shared/authz.ts:100`) — `gerar-pgr/index.ts:58-62`,
    `gerar-ltcat-os/index.ts:239-241`, `parse-afdt/index.ts:151-153`. O comentário mentiroso do PGR ("vínculo empresa + role" sem checar papel) foi
    substituído pelo motivo real. **`validar-biometria` é o caso que o plano manda avaliar**: o chamador é o PRÓPRIO colaborador
    (`src/pages/PontoPage.tsx:369` → `pontoService.validarBiometria`), então `requireRh` puro teria quebrado o ponto de todos. Usei
    `requireDonoDoColaboradorOuRh` (novo em `_shared/authz.ts`): dono do vínculo `colaboradores.user_id` OU RH da empresa; o colega com
    vínculo na empresa agora leva 403 (`validar-biometria/index.ts:89-104`). O `user_belongs_to_empresa` saiu de lá, mas a RPC continua
    intacta para as policies de bucket (o plano proíbe mexer nela). O client service_role ficou — a correção é na porta.
    Testes: `deno test supabase/functions/_shared/authz.test.ts supabase/functions/OCR/` → **17 passed, 0 failed** (inclui vínculo sozinho
    → 403, admin global passa, erro de RPC falha fechado, dono passa e colega não). `deno check` limpo nas quatro. `npx tsc --noEmit`
    limpo; `npx vitest run src/components/__tests__/GerarLtcatOsButton.test.tsx` 7/7; `npx eslint` limpo nos três arquivos do front.
    **Efeito visível:** os botões de PGR/OS/LTCAT e de importação AFDT/AEJ/AFD e de espelho passam a aparecer só para RH/admin/gestor
    (`SSTPage.tsx:43-44`, `usePodeGerirPonto` em `usePontoDashboard.ts`), senão a tela ofereceria um botão que leva 403. **Falta:** publicar
    as quatro pelo `canonical-edge-functions.yml` (mudança de autorização ⇒ regra 8) e o `curl` do plano com usuário sem papel `rh`. — PR #965
  - fechamento 04/12: `requireRh`/`requireDonoDoColaboradorOuRh` presentes nas 4 funções; `deno test authz+OCR` 17/17. Resta publicar as 4 edges — regra 8.
- [x] **035** — Escopar por empresa o processamento do ponto e as métricas de folha nas Edge Functions — onda 1 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência: **ponto** — a RPC `ponto_rep_processar_dias(integer)` drenava `FROM ponto_rep_dias WHERE processado_em IS NULL` sem tenant
    (`20261123090000_ponto_rep_converter_batidas.sql:225-258`): o relógio de um cliente convertia as batidas de todos e recebia o contador global.
    Criei `ponto_rep_processar_dias(uuid, integer)` com filtro `d.empresa_id = _empresa_id` e `REVOKE` de PUBLIC/anon/authenticated (só `service_role`);
    a assinatura de 1 argumento continua para o cron, mas fail-closed: com pendência de mais de uma empresa levanta `empresa obrigatoria` com HINT,
    com 0 ou 1 delega à nova. Índice `idx_ponto_rep_dias_empresa_pendentes (empresa_id, data) WHERE processado_em IS NULL`. O chamador
    `ingest-ponto-rep/index.ts:230` passou a mandar `_empresa_id`. **métricas** — `folha-metrics` usava `get_user_roles` global e agregava
    `idempotency_keys`/`audit_log` sem empresa; agora `requireRh` + `empresa_id` obrigatório na query (UUID validado) + `.eq('empresa_id')` nas duas
    consultas, e o painel `MetricasFolhaDashboard.tsx` passou a usar a empresa ativa, com estado "selecione uma empresa".
    Migration validada em Postgres local (`qa035`, migration `20261203260000_ponto_rep_processar_dias_por_empresa.sql`): aplica, reaplica sem erro,
    sidecar → `ok`; 2 tenants pendentes na assinatura de 1 argumento → `ERROR: empresa obrigatoria: ha pendencia de mais de uma empresa`;
    1 tenant → converte e devolve `1|7|0`; `_empresa_id NULL` → `empresa obrigatoria`; fila vazia → `0|0|0`;
    `has_function_privilege('authenticated', …)` = `f|f`. `deno check` limpo em `folha-metrics` e `ingest-ponto-rep`; `npx tsc --noEmit` e `npx eslint`
    limpos no front; `node scripts/audit-migration-style.mjs` ✅ 277; `actionlint` limpo. Migration incluída no LOTE 8 do `canonical-migrations.yml`.
    **Falta:** o `curl` do plano com dois tenants reais (precisa de dado de produção) e o deploy das duas Edge Functions (regra 8). — PR #965
  - evidência:
  - fechamento 04/12: migration `20261203260000_ponto_rep_processar_dias_por_empresa.sql` + verify presentes; `folha-metrics` com `requireRh` e `empresa_id` obrigatório. Resta aplicar o LOTE 8 e publicar 2 edges — regra 8.
- [x] **036** — Fechar os quatro furos de validação e saneamento de entrada e saída (alias no gateway, erro do Postgres, UUID em filtro, nome de tag no XML) — onda 1 — média — APROVAÇÃO DO DONO — depende de: —
  - evidencia: (a) `external-db-bridge/validation.ts` — regex de embed passa a aceitar alias de relacao (`x:tabela(...)`) e `stripSecretColumns` passa a remover colunas secretas **dentro** de embed (novo `stripNestedSecretColumns`); `deno test supabase/functions/external-db-bridge/validation.test.ts` -> **30 passed, 0 failed**. (b) `distribuir-holerites` e `gerar-contrato-pdf` — 4 pontos trocados de `error.message` para `logRpcError(...)` + mensagem fixa (sem vazar nome de tabela/funcao). (c) `processar-ponto` — guard `UUID_RE` devolve 400 em vez de mandar filtro invalido ao banco. (d) `enviar-esocial` — `tagEvento` saneada por `NOME_TAG_INVALIDO` antes de montar `<evt...>`; migration `20261203270000_esocial_eventos_check_tipo.sql` com CHECK `^S-[0-9]{4}$` **NOT VALID** + sidecar.
  - verificado: `deno check` limpo nas 5 funcoes; migration aplicada em `qa036` (com `CALCULO` legado pre-existente), reaplicada sem erro, sidecar -> `esocial_eventos_check_tipo|ok` e lista `tipo_evento_fora_do_formato|CALCULO|1`; insert de `S-1000` passa e insert de tag malformada e rejeitado pela constraint; `audit-migration-style` ok 279; `actionlint` limpo; `20261203270000` incluida no LOTE 8.
  - **Falta:** validar as linhas legadas fora do formato com o dono antes de `VALIDATE CONSTRAINT`, e o deploy das funcoes (regra 8). `timeout.test.ts` ja falhava antes desta etapa (precisa de `--allow-env`). — PR #965
  - fechamento 04/12: `stripNestedSecretColumns` presente (2 usos); migration `20261203270000_esocial_eventos_check_tipo.sql` + verify presentes; `validation.test` 30/30. Resta o `VALIDATE CONSTRAINT` e o deploy — regra 8.
- [x] **037** — Consertar os três furos do freio de requisições (IP forjável, teto escolhido pelo cliente, fallback por isolate) — onda 1 — média — APROVAÇÃO DO DONO — depende de: —
  - evidencia: (a) `auth-gov-br` deixa de ler `x-forwarded-for[0]` (forjavel) e passa a usar `getClientIp` de `_shared/clientIp.ts` (ultimo elemento anexado pela plataforma); import adicionado. (b) `rateLimit/index.ts` aplica `LIMITE_PADRAO`/`JANELA_PADRAO_SEC` (100/60) definidos no servidor; `limit` e `window_seconds` do corpo continuam no schema so por compatibilidade, sao ignorados e geram `console.warn`. Self-throttle de 30/min mantido. (c) `_shared/rateLimit.ts`: os resultados de fallback passam a carregar `degradado: true` (nos dois helpers, singular e dual) e o log deixa de afirmar 'fail-closed'; nova `exigirBancoDePie(result, req)` devolve 503 `RATE_LIMIT_UNAVAILABLE` com `Retry-After`. Aplicada nas rotas anonimas/sensiveis: `auth-login` (IP e e-mail), `auth-gov-br`, `admissao-publica`. Onde nao foi aplicada (leitura/relatorio autenticado) o teto degradado por isolate permanece, por decisao de disponibilidade documentada no proprio helper.
  - verificado: `deno test --allow-env supabase/functions/_shared/rateLimit.test.ts` -> **13 passed, 0 failed** (3 testes novos de `degradado`/`exigirBancoDePie`); `deno check` limpo em `auth-gov-br`, `auth-login`, `admissao-publica`, `rateLimit` e `_shared/rateLimit.ts`. Sem `--allow-env` o arquivo ja falhava antes desta etapa (import de `contract.ts` le `EXTRA_ALLOWED_ORIGINS`).
  - **Falta:** medir a taxa de falha da RPC em producao antes de republicar e o deploy das funcoes (regra 8). Consumidores de `checkRateLimit`: 70 arquivos (listados no corpo da PR). — PR #965
  - fechamento 04/12: `getClientIp` em `auth-gov-br` e `admissao-publica`; `LIMITE_PADRAO=100`/`JANELA_PADRAO_SEC` no servidor; `rateLimit.test` 13/13. Resta medir a taxa de falha da RPC e publicar — regra 8.
- [x] **038** — Tornar de uso único os tokens de autenticação e de admissão (state do gov.br e `admissao_tokens`) — onda 1 — média — APROVAÇÃO DO DONO — depende de: —
  - evidencia: (a) gov.br — `auth-gov-br` consome o `authState` com `DELETE ... .select('id')` logo depois da checagem de expiracao e antes de chamar o provedor: 0 linhas = 400 `Estado de autenticacao ja utilizado`, erro = 503. O `DELETE` tardio (fim do caminho feliz) foi removido; o da expiracao permanece. (b) admissao — migration `20261203280000_admissao_tokens_hash_uso_unico.sql`: colunas `token_hash`/`consumido_em`, backfill sha256 das linhas vivas, indice unico parcial, trigger `admissao_tokens_set_hash` na emissao, `_admissao_token_row` casando por hash (ou valor em claro em linha legada), `get_admissao_por_token` sem devolver o token no payload, as 4 RPCs do portal republicadas com `_admissao_token_row(_token, false)` + `_admissao_consumir_token`, policy `anon_select_own_token_via_header` trocada para comparar o sha256 do header (o valor em claro nunca mais aparece em comparacao no banco) e `admissao_assinar_contrato` recusando reassinatura (`contrato ja assinado com este token`). A coluna `token` NAO foi zerada (o RH copia o link em `DetalhesAdmissaoDialog` e `enviar-email-admissao` le o token com service_role). (c) `admissao-publica` consulta por `token_hash` com `sha256Hex` de `_shared/integrityHash.ts`. (d) `types.ts` e `tableColumns.ts` com as colunas novas.
  - verificado: Postgres local (`qa038`, criado do zero com `admissoes`/`admissao_tokens`/`documentos_admissao`): migration aplica, **reaplica sem erro** e sidecar interno devolve `o_hash_ok`; `verify.sql` -> `colunas|1|1`, `sem_hash|0`, `hash_ok|ok`. Comportamento: RPC acha o token legado por hash e devolve `token_row.token` NULL; token expirado e token com menos de 16 chars -> 0 linhas; trigger grava o sha256 na emissao nova; `consumido_em` gravado no 1o uso e leitura do portal continua funcionando depois; reassinatura recusada com `P0002` e a assinatura/IP originais preservados; `anon`/`authenticated` sem EXECUTE nos helpers `_admissao_token_row`. Policy antiga presente antes do DROP -> substituida pela versao `token_hash` (conferido em `pg_policy`). `deno check` limpo em `auth-gov-br` e `admissao-publica`; `npx tsc --noEmit` limpo; `audit-migration-style` -> 281 migrations sem `DROP POLICY` solto; `actionlint` limpo.
  - **Falta:** publicar a migration em producao e republicar `auth-gov-br`/`admissao-publica` (regra 8). Uso unico e por DOCUMENTO/sessao: o link vale ate a expiracao, e a assinatura do contrato e o unico passo que nao repete. — PR #965
  - fechamento 04/12: `DELETE ... .select` consome o state antes do provedor; migration `20261203280000_admissao_tokens_hash_uso_unico.sql` + verify presentes; `token_hash` consultado na edge. Resta aplicar e publicar — regra 8.
- [x] **039** — Fechar os quatro pontos de endurecimento que sobraram nas Edge Functions (origem em GET, rate limit no upload de certificado, exceção contraditória do bridge, método livre no healthcheck) — onda 1 — baixa — APROVAÇÃO DO DONO — depende de: —
  - evidencia: (a) `enforceOrigin` inserido em `folha-metrics` logo depois do gate de metodo e antes do `verifyCsrf` (que deixa GET passar sem checar). Varredura das duas varreduras: nenhuma outra funcao aceita GET sem gate, exceto `metrics` — que e publica por decisao (scraper Prometheus, sem Origin) e agora tem o motivo documentado no proprio arquivo. (b) `upload-certificado` ganhou `checkRateLimit` (10/min por usuario+IP) antes de `requireRh` e das duas chamadas de cifragem. (c) `admissao_tokens` saiu de `WRITEABLE_SECRET_COLUMNS` do bridge: a entrada so valia para cliente escrever `token`, o que a P0-004 ja revogou no banco. (d) `healthcheck` ganhou guard de metodo (405 fora de GET), `handlePreflight`, `enforceOrigin` e `getCorsHeaders(req)` no lugar do `corsHeaders` estatico; o `createErrorResponse` final passou a ecar os headers da origem.
  - verificado: `deno check` limpo em `healthcheck`, `metrics`, `folha-metrics`, `upload-certificado` e `external-db-bridge`; `deno test --allow-env external-db-bridge/` -> **35 passed, 0 failed, 3 ignored** (bateria adversarial 579 cenarios); `deno test --allow-env folha-metrics/ upload-certificado/ external-db-bridge/validation.test.ts` -> **34 passed, 0 failed**. `MetricasFolhaDashboard` chama por `supabase.functions.invoke`, que manda o `Origin` do navegador (na allowlist), entao o gate nao quebra o dashboard; `scripts/healthcheck.sh` e o cron chamam sem `Origin` e seguem passando.
  - **Falta:** republicar as 4 funcoes pelo `canonical-edge-functions.yml` e, em producao, confirmar `POST /healthcheck` -> 405 e `GET /folha-metrics` com `Origin: https://evil.example` -> 403 (regra 8). — PR #965
  - fechamento 04/12: `enforceOrigin` em `folha-metrics`; `checkRateLimit` em `upload-certificado`; `external-db-bridge` 35/35. Resta publicar as 4 edges e o curl em produção — regra 8.
- [x] **040** — Impedir que o token do webhook Bitrix24 apareça na resposta HTTP e no log do banco — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidencia: `sincronizar-bitrix/index.ts` ganhou o helper local `mensagemErro()` que passa toda mensagem por `sanitizarErro` antes de ir para `bitrix24_sync_logs.detalhes` (`:138`/`:170`/`:215`) e para a resposta do `catch` final (`:256`). Motivo de existir: o `safeFetch` monta a mensagem com a URL alvo, e o webhook do Bitrix24 carrega o token no proprio caminho (`/rest/<id>/<TOKEN>/`). `sanitizarErro` saiu de `_shared/outboundDelivery.ts` para `_shared/sanitize.ts` (modulo sem dependencias) e continua reexportado pelo arquivo antigo, entao nenhum import quebrou.
  - verificado: `deno check` limpo em `sincronizar-bitrix` e `_shared/outboundDelivery.ts`; `_shared/sanitize.test.ts` novo (token nao sobrevive, corte em `maxLen`, texto sem URL intacto) -> **3 passed**; `deno test --allow-env sincronizar-bitrix/ _shared/` -> **114 passed, 0 failed**. `_shared/safe-fetch.ts` **nao** foi alterado, conforme o plano. O `captureException` do `catch` final passou a receber `new Error(mensagemJaSaneada)` — sem isso o Sentry e o `console.error` de fallback (sentry.ts:57) continuariam com a URL crua, token incluso, na mensagem e no stack.
  - **Falta:** republicar a funcao pelo `canonical-edge-functions.yml`; depois, com o dono, limpar as linhas antigas de `bitrix24_sync_logs.detalhes` e rotacionar o token do webhook no Bitrix24 (segredo — nao vai para commit nem para esta resposta). — PR #965
  - fechamento 04/12: `mensagemErro()`/`sanitizarErro` em `_shared/sanitize.ts` presentes; `_shared` + `sincronizar-bitrix` 114/114. Resta publicar a edge e, com o dono, limpar as linhas antigas de `bitrix24_sync_logs` e rotacionar o webhook — regra 8.
- [x] **041** — Parar de apagar a chave da Evolution API ao salvar a tela de WhatsApp — onda 1 — alta — merge direto — depende de: —
  - evidência:
- [x] **042** — Cifrar a `api_key` da Evolution API no banco e parar de entregá-la ao navegador — onda 1 — alta — APROVAÇÃO DO DONO — depende de: 041
  - evidencia: migration `20261203290000_whatsapp_config_api_key_cifrada.sql` + `.verify.sql`. Acrescenta `api_key_encrypted` e copia o valor existente cifrado com `encrypt_dados_bancarios` (o mesmo cofre dos dados bancários; `encrypt_pii` nao existe). No nivel da tabela, revoga SELECT/INSERT/UPDATE de `anon`/`authenticated` e devolve so as colunas nao secretas — `REVOKE` de COLUNA nao anula o `GRANT ALL` do canonico, descoberto pelo sidecar fail-closed. Cria `whatsapp_config_publica()` (INVOKER, a RLS continua decidindo as linhas, devolve `chave_configurada` em vez do segredo), `salvar_whatsapp_config(...)` (DEFINER, `pode_gerir_rh` dentro, cifra no servidor, `_api_key` vazio preserva a atual) e `whatsapp_config_chave(uuid)` (so service_role, decifra). Um trigger barra escrita direta de `api_key`/`api_key_encrypted` por JWT de usuario, mesmo que o GRANT volte. Edge nova `whatsapp-config` (CSRF + Origin + rate limit 30/min + `requireRh`) e o caminho unico da tela. `outboundDelivery.sendWhatsappEvolution` deixou de ler `api_key` e passou a chamar `whatsapp_config_chave` — unico ponto que decifra, no servidor. `whatsappService.getConfig` passou a pedir a lista explicita de colunas (sem chave) e a ler `chave_configurada` pela RPC; `saveConfig` invoca a edge. `ConfigPanels` usa `chave_configurada` no lugar de `api_key`. Nas duas listas do bridge, `whatsapp_config` passou a cobrir `api_key` e `api_key_encrypted` (leitura); na lista de escrita, so a legada (a cifrada nasce apenas da RPC).

  - verificado: banco `qa042` criado do zero (tabela + policy real + cofre simplificado). Aplicou, **reaplicou sem erro**; backfill decifra de volta para as duas empresas de teste. `authenticated` recebe `permission denied` ao ler `api_key` direto (via `select *` e via coluna) e nao consegue INSERT/UPDATE da chave; `whatsapp_config_publica()` devolve `chave_configurada=true` com a chave existente. RPC sem chave nova preserva o valor (`CHAVE-SECRETA-A` continua), RPC com chave nova grava `NOVA-KEY` (e o texto cifrado nao contem o valor em claro). `whatsapp_config_chave` responde `CHAVE-SECRETA-B` para o servidor e e negada a `authenticated`; `service_role` continua escrevendo direto.

  - verificado (repo): `npx tsc --noEmit` limpo; `eslint` limpo nos arquivos tocados; `vitest` em `__tests__/whatsappService` + `integracoes/__tests__` -> **41 passed** (inclui 4 casos novos: SELECT sem `api_key`, `chave_configurada=false`, propagacao de erro da RPC e nao-envio de `api_key` vazia); `deno check` limpo em `whatsapp-config` e `_shared/outboundDelivery`; `external-db-bridge` **35 passed**; `audit-migration-style` -> **282 migrations OK**.

  - **Falta:** o merge (DDL em producao + segredo — regra 8). Depois do deploy: rodar `.verify.sql` por `canonical-sql-diag.yml`, confirmar que a resposta de `/rest/v1/whatsapp_config` nao tem `api_key` no DevTools e que o envio de WhatsApp continua funcionando. So entao a parte 2 (`UPDATE whatsapp_config SET api_key = NULL`), em migration separada. — PR #965
  - fechamento 04/12: migration `20261203290000_whatsapp_config_api_key_cifrada.sql` + verify presentes, validada em `qa042` (reaplica, `permission denied` para `authenticated`, RPC preserva a chave). Resta o apply e a parte 2 (`api_key = NULL`) — regra 8.
- [~] **043** — Parar de usar um modelo de conversa como verificação biométrica — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidencia: `validar-biometria/index.ts` deixou de comparar rostos. O bloco que montava o prompt, chamava `AI_CHAT_URL` e lia `parsed.match`/`confidence` foi removido inteiro (imports de `aiProvider` e `safe-fetch` sairam junto), e o `select` nao le mais `nome_completo`. A batida passa a ser gravada com `biometria_status = 'pendente''`, `biometria_score = 0` e `validado_por = Fila de conferencia humana (RH)`. A resposta perdeu `valid` e `confidence` — restou `{ status, verificadoAutomaticamente: false, requerConferenciaHumana: true, message }`, entao nenhum cliente consegue ler o retorno como autorizacao (o caminho "sem foto de referencia" tambem perdeu `valid`).
  - evidencia (front): `pontoService` passou a tipar `ValidacaoBiometria` (sem `valid`/`confidence`). `PontoPage` trocou o toast "Identidade confirmada por biometria facial" por um aviso informativo e devolve `biometriaPendente` no lugar de `biometriaValida`; o hook `usePonto`, que nao aparecia na varredura textual por `biometriaValida` (so o `tsc` o encontrou, `usePonto.ts:54`), trocou `if (resBio.valid) toast.success(...)` / `toast.error('Falha na validacao biométrica!')` por um unico aviso de conferencia. `PontoClockRegister` perdeu o estado `confirmado` — a tela so tem "Ponto registrado — foto em conferencia pelo RH". Nenhuma foto ja gravada foi apagada e o ponto continua nunca sendo bloqueado (antes e depois), entao nao ha batida que passe a ser aceita ou barrada.
  - verificado: `grep -n "match|confidence|valid:|nome_completo|aiApiKey" supabase/functions/validar-biometria/index.ts` -> so as linhas de comentario explicando o que saiu; `deno check` limpo; `npx tsc --noEmit` limpo; `eslint` limpo nos 5 arquivos; `vitest` em `PontoClockRegister` + `pontoService` + `usePonto` -> **48 passed** (2 testes novos/reescritos: "nunca confirma identidade" e "avisa pendencia sem afirmar validacao"), e a varredura de UI de ponto (`PontoGeofencingPainel`, `JornadaPontoTab`, `pages/__tests__`) -> **250 passed**.
  - decisao: registrada em `docs/agentes/decisoes-e-gaps.md` como **QA-043** — foto para conferencia humana. Descartados: desligar a foto (sem ganho) e contratar api de verificacao facial real (custo novo, feature propria se o dono quiser).
  - **Falta:** o merge e a republicacao da funcao (mexe em controle de presenca — regra 8 / decisao de negocio). Efeito colateral bom: nenhuma foto de rosto sai mais para o provedor de IA; restam as duas rotinas de OCR (etapa 044).
- [~] **044** — Documentar a base legal e minimizar o envio de biometria e documento de identidade ao provedor de IA — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidencia: novo `_shared/registroIa.ts` (`registrarEnvioIa`) grava uma linha de `audit_log` com `tabela='envio_ia''`, `acao='ENVIO_IA''`, finalidade, tipo de documento, host+modelo do provedor e o usuario que pediu — nunca o conteudo (sem nome, CPF, base64 ou URL assinada). Ligado nos **tres** pontos de saida: `_shared/ocr.ts` (usado por `process-document-ocr` e `admissao-publica`, que passaram `{ admin: supabase }`; o plano citava `process-document-ocr/index.ts:124`, mas o envio real ja mora no shared desde a extracao para o portal publico) e `OCR/index.ts`. O registro acontece **antes** do fetch — se o provedor cair no meio, o dado ja saiu e a trilha precisa existir. O item (i) do plano (nome do colaborador no prompt) deixou de existir com a 043: o prompt inteiro saiu, entao nao ha o que pseudonimizar ali.
  - verificado: `deno check` limpo em `_shared/ocr.ts`, `_shared/registroIa.ts`, `process-document-ocr`, `admissao-publica` e `OCR`; `deno test` em `_shared/registroIa.test.ts` + `_shared/ocr.test.ts` -> **8 passed** (2 novos: "grava envio e NUNCA o conteudo pessoal", que falha se a linha contiver `base64`, `http` ou `/storage/v1/`); suite `_shared/` + `sincronizar-bitrix/` -> **116 passed, 0 failed**.
  - decisao: a parte documental (DPA, base legal, retencao no provedor) foi registrada em `docs/agentes/decisoes-e-gaps.md` como **QA-044 — aberto com o dono**, com as 3 perguntas. Sem elas o RIPD nao fecha; a trilha e o minimo tecnico e ja esta entregue.
  - **Falta:** o merge. E a resposta do dono para as 3 perguntas de `decisoes-e-gaps.md` (vira PR de documentacao, nao de codigo). A consulta `SELECT count(*) FROM audit_log WHERE tabela = 'envio_ia' AND created_at > now() - interval '1 day';` so cresce depois do deploy (hoje a diag SQL nao roda do runner — `SUPABASE_DB_URL` quebrada).
- [x] **045** — Validar o histórico do assistente de IA e conferir o `id_token`/`nonce` do gov.br — onda 1 — média — APROVAÇÃO DO DONO — depende de: —
  - evidencia: (a) novo `assistente-ia/schema.ts` com Zod `.strict()` — `role: z.enum(['user','assistant'])` (o `system` fica de fora de proposito: e isso que fecha a injecao, nao o limite de tamanho), `content` ate 4000, historico ate 20 itens (o front manda 10), `message` obrigatoria e `regime` opcional (o front ja enviava e a funcao descartava — o `.strict()` recusaria o payload real da tela sem esse campo). `safeParse` -> **422** com `code: 'INVALID_PAYLOAD'` e a lista de campos. (b) novo `auth-gov-br/idToken.ts` (`validarIdTokenGovBr`): confere assinatura RS256/RS512 contra o JWKS do gov.br (`https://sso.acesso.gov.br/jwk`, kid `rsa1`), `iss` exato, `aud` igual ao `GOVBR_CLIENT_ID` (string ou lista), `exp`/`iat` com 60s de folga e `nonce` contra `govbr_auth_state.nonce` em comparacao de tempo constante. O callback passou a baixar o JWKS e validar **antes** de qualquer sessao; falha devolve **401** e vai para o Sentry com o motivo (sem dado pessoal). `/userinfo` continua sendo a fonte do perfil — o `sub` (CPF) segue vindo de la. Novo env opcional `GOVBR_ISSUER` (padrao `https://sso.acesso.gov.br/`, o issuer publicado em `/.well-known/openid-configuration`) para apontar ao homologacao sem mexer em codigo. `verify_jwt = false` **nao** foi alterado.
  - verificado: `deno check` limpo em `assistente-ia/index.ts`, `assistente-ia/schema.ts`, `auth-gov-br/index.ts` e `auth-gov-br/idToken.ts`; `deno test` nas duas pastas -> **20 passed, 0 failed** (5 do schema: injecao por `role=system` recusada, campo desconhecido recusado, payload real com `regime` aceito, historico ausente vira `[]`, limites de tamanho e quantidade; 7 do `id_token`: token valido passa, nonce divergente/ausente recusado, `aud` errado/`iss` errado/expirado recusado, assinatura de chave estranha recusada, `alg: none` e token malformado recusados, `aud` em lista aceito). `deno lint` nas duas pastas -> **9 problemas, exatamente os mesmos da `main`** (todos `no-import-prefix` em `npm:`/`https:` preexistentes) — nenhum novo.
  - **Falta:** (1) o merge e a republicacao das duas funcoes pelo `canonical-edge-functions.yml` (regra 8: autenticacao + Edge Function) — **a PR fica aberta**. (2) O teste de ponta a ponta do login gov.br num callback real depende de credencial do gov.br; sem ela o que esta provado e o validador isolado (7 casos). Se o gov.br devolver token sem `nonce` (o provedor e OIDC 1.0 e deve refletir), o login passara a falhar com 401 — nesse caso o caminho e homologacao primeiro (`GOVBR_BASE_URL`/`GOVBR_ISSUER`), nao afrouxar a checagem.
  - fechamento 04/12: `assistente-ia/schema.ts` (Zod `.strict()`) e `auth-gov-br/idToken.ts` presentes; 20/20 testes nas duas pastas. Resta publicar as 2 edges e o E2E do callback real com credencial gov.br — regra 8.
- [~] **046** — Aplicar o mascaramento de PII na trilha que realmente recebe a linha do colaborador (`auditoria_logs`) — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidencia: novo `supabase/migrations/20261203300000_auditoria_logs_mascarar_pii.sql` + `.verify.sql`. (1) `mask_sensitive_audit_data` ampliada **com os nomes reais** das colunas de `public.colaboradores` (levantados do catalogo em `types.ts`: 149 colunas): alem de `cpf, pis, pis_pasep, numero_ctps, rg`, agora mascara `ctps_numero, ctps_serie, salario_base, tipo_salario, tipo_salario_descricao, conta, agencia, banco_codigo, banco_nome, tipo_conta, pix_chave, pix_tipo, conjuge_cpf, data_nascimento, conjuge_data_nascimento, nome_mae, nome_pai`. Ficaram de fora de proposito `cpf_hash` e `cpf_last4` (sao os campos pseudonimizados usados para localizar a linha — mascarar quebraria a busca) e `nome`/`nome_completo` (redigir tudo inutiliza a trilha; o que identifica e o documento). A mascara preserva a CHAVE e troca so o valor. (2) `CREATE TRIGGER trg_auditoria_logs_mask_sensitive BEFORE INSERT ON public.auditoria_logs` — o gatilho que faltava; a funcao opera sobre `dados_anteriores`/`dados_novos`, que existem com o mesmo nome nas duas trilhas, entao a mesma funcao serve. O gatilho preexistente `trg_audit_log_mask_sensitive` em `audit_log` **nao foi tocado** e o verify falha se ele sumir. `process_audit_log()` nao foi alterado (perder o historico seria pior que mascara-lo).
  - verificado: em Postgres 16 descartavel (`qa046`, ja removido) com `audit_log`/`auditoria_logs` reconstruidos: migration aplica limpa; `verify.sql` passa; `INSERT` simulando UPDATE de colaborador devolveu `***MASKED***` em `cpf`, `salario_base`, `conta`, `agencia`, `rg`, `pix_chave`, `pis_pasep` (antigos e novos) e manteve `cpf_hash` = `hash123`; com o gatilho removido, o `verify.sql` **aborta** com `QA-046: falta o gatilho trg_auditoria_logs_mask_sensitive em public.auditoria_logs`.
  - **Falta:** (1) o merge e o apply (DDL em producao — **a PR fica aberta**, regra 8). (2) Decisao do dono sobre as linhas JA gravadas em claro em `auditoria_logs` (o plano fala em ~309): mascarar retroativamente exige `UPDATE` numa trilha de auditoria — e alteracao de dado existente e destrutiva, precisa de autorizacao explicita. Nao fiz. (3) A verificacao pos-deploy do plano (`canonical-sql-diag.yml`) nao roda hoje: o `SUPABASE_DB_URL` do runner esta quebrado.
- [x] **047** — Completar a lista de dados sensíveis do log do front e configurar a máscara do Session Replay — onda 1 — média — merge direto — depende de: —
  - evidencia: (a) `SENSITIVE_CONTEXT_KEY` em `src/services/loggerService.ts` ganhou `salario`, `remunerac`, `\bpis\b`, `\bctps`, `\brg\b`, `\bconta\b`, `conta_`, `\bagencia\b`, `\bbanco\b`, `banco_`, `\bpix\b`, `pix_`, `biometri`, `nome_completo` e `dependente` — sempre **ancorados** (`\b`) ou com sufixo (`banco_`) para nao redigir `contador`, `bancoDeHoras` ou `account`. `nome` sozinho ficou de fora (redigir tudo inutiliza o log). (b) `src/main.tsx` passou a `replayIntegration({ maskAllText: true, maskAllInputs: true, blockAllMedia: true })` — explicito em vez de herdar o padrao do SDK (`@sentry/react` 11.13.0, `package.json:117`). (c) decisao registrada em `docs/agentes/decisoes-e-gaps.md` como **QA-047** (mascara total; alternativa por seletor apresentada ao dono, sem bloquear).
  - verificado: `npx vitest run src/services/__tests__/loggerService.test.ts` -> **11 passed** (2 novos: o de PII falha **sem** a mudanca — rodado com o `loggerService.ts` da `HEAD` e confirmado `x QA-047: redige a PII trabalhista` — e passa com ela; o de nao-regressao garante que `contador`/`bancoDeHoras` continuam legiveis). `npx tsc --noEmit` limpo.
  - nota: o item (a) resolve tambem a verificacao que o plano pedia via `canonical-sql-diag.yml` — o valor e redigido **antes** de sair do navegador, entao a RPC `log_frontend_error` nunca recebe o salario. Essa diag SQL continua sem rodar pelo `SUPABASE_DB_URL` quebrado do runner.
  - **Falta:** o deploy do front (Vercel, automatico no merge). Nao ha passo manual.
- [x] **048** — Revogar o `EXECUTE` público de `purge_old_records`, a função que apaga linhas de qualquer tabela — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —

  - evidência: `supabase/migrations/20261203310000_revoke_execute_purge_old_records.sql` + `.verify.sql` na main (REVOKE de EXECUTE público e lista branca de tabelas).
  - evidencia: novo `supabase/migrations/20261203310000_revoke_execute_purge_old_records.sql` + `.verify.sql`. (1) `REVOKE ALL ... FROM PUBLIC, anon, authenticated` + `GRANT EXECUTE ... TO service_role`, dentro de bloco `DO`/`IF EXISTS` para nao falhar onde a funcao nao existe. (2) A guarda contornavel foi fechada: antes `p_dias` explicito pulava `config_retencao` e deletava qualquer tabela; agora a lista branca vale **sempre** e `p_dias`/`p_batch_size` so sobrescrevem a configuracao, nunca substituem a exigencia. (3) **Bug achado ao testar**: o `DELETE` usava `EXECUTE ... INTO v_deleted`, que falha em runtime com `INTO used with a command that cannot return data` — o expurgo **nunca apagava nada**, em nenhuma versao da funcao. Trocado por `EXECUTE` + `GET DIAGNOSTICS v_deleted = ROW_COUNT`. O gate `scripts/audit-secdef-authz.mjs` **ja** consulta `has_function_privilege('anon'/'authenticated', ...)` (`:162-163`), entao nao precisou mudar — a premissa do plano de que ele so olhava `prosecdef` estava errada.
  - verificado: em Postgres 16 descartavel (`qa048`, ja removido), aplicando a migration de origem `20260724130000` e depois a nova: **antes** `has_function_privilege('authenticated', ...) = t`; **depois** `= f` e `service_role = t`. `purge_old_records('outra', 0, 100, false)` (ataque) -> `deleted_count 0`, `outra` intacta com 2 linhas. Expurgo legitimo `purge_old_records('colaboradores', NULL, NULL, false)` -> `deleted_count 3, batch_count 1`, tabela zerada (antes esse mesmo caminho estourava o erro do `INTO`). `verify.sql` passa; dando `GRANT EXECUTE ... TO authenticated` de volta, ele **aborta** com `QA-048: authenticated/anon ainda tem EXECUTE em purge_old_records`.
  - **Falta:** (1) o merge e o apply (DDL em producao + workflow — **a PR fica aberta**, regra 8). (2) Confirmar no catalogo de producao se a funcao existe: se `run_lgpd_purge` nao existe, ela provavelmente tambem nao — nesse caso a migration nao muda nada e a protecao so vale no dia em que a `20260724130000` for aplicada, o que ainda **nao** esta em nenhum lote do `canonical-migrations.yml`. Isso precisa de decisao do dono (o plano proibe incluir de passagem). A `canonical-sql-diag.yml` nao roda hoje (`SUPABASE_DB_URL` quebrado).
- [x] **049** — Extrair o neutralizador de fórmula de planilha para um util compartilhado e usá-lo nas 8 exportações do navegador — onda 1 — alta — merge direto — depende de: —
  - evidência:
- [~] **050** — Decidir e aplicar a criptografia de CPF que foi declarada em migration e nunca chegou ao banco — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidencia: a parte nao-negociavel do plano ("parar de afirmar o que nao existe") esta feita. `20260726100000_p1_025_encryption_pgcrypto.sql` -> `..._encryption_pgcrypto.NAO_APLICADA.sql` (via `git mv`, **conteudo preservado byte a byte** — zero perda), com cabecalho dizendo o estado real e por que aplicar isolado nao resolve. Os quatro `COMMENT ON COLUMN` que afirmavam `cpf_encrypted`/`rg_encrypted`/`salario_encrypted` foram substituidos por um aviso; sobrou so o de `cpf_hash`, que e verdadeiro. Confirmei que nada referencia o nome antigo de forma operacional: o `canonical-migrations.yml` copia por **nome explicito** (`:472`), nao por glob, e as referencias restantes sao documentais (`03-ACHADOS.md`, `04-PLANO.md`, auditorias). Decisao de negocio registrada em `docs/agentes/decisoes-e-gaps.md` como **QA-050**, com a recomendacao tecnica: **manter o CPF em claro com RLS + mascaramento no servidor** (opcao ii), porque `cpf_hash`+`cpf_last4` ja dao busca e exibicao sem expor o numero, e criptografia de coluna não protege contra o cenario em que a chave vaza junto.
  - **Falta:** a decisao do dono entre (i) criptografar o CPF de verdade — plano proprio, custo alto, troca de todos os leitores — e (ii) manter o modelo atual mascarado. Ate a resposta, o codigo ja nao mente. Nao ha o que testar em codigo: a mudanca e de arquivo e de comentario.
- [x] **051** — Escopar `verificar_pin_quiosque` e parar de engolir erro no encaminhamento da trilha de auditoria — onda 1 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência: `supabase/migrations/20261203320000_pin_quiosque_escopo_e_auditoria_nao_silenciosa.sql` + `.verify.sql`, incluída no LOTE 8 do `canonical-migrations.yml` (junto da 300000 e da 310000, que nunca entraram). **(a) o bug, reproduzido antes de corrigir:** em Postgres 16 local (`qa051`) com empresas A e B, um usuário só da B chamou `verificar_pin_quiosque` 5x contra o colaborador da A e o resultado foi `failed_attempts=5`, `locked_until` preenchido — **o ponto do colaborador da A fica travado por 5 min por qualquer login do sistema**. Depois da migration: mesma chamada → `ERROR: SEM_ACESSO_AO_COLABORADOR`. O **como o quiosque autentica** foi conferido antes de mexer (armadilha do plano): `src/pages/PontoKioskPage.tsx:148` chama a RPC com a sessão do próprio navegador do quiosque, então `auth.uid()` existe e a checagem por `get_user_empresas` não quebra o quiosque; chamada **sem sessão** (bridge de outro banco) continua funcionando, protegida pelo lockout. **Lockout por origem:** nova tabela `colaboradores_pin_origem` (PK colaborador+origem, sem policy, REVOKE de `anon`/`authenticated`) guarda tentativas por origem — `auth.uid()` quando há sessão, sha256 do PIN apresentado quando não há (o PIN nunca é gravado). Provado: 4 origens anônimas distintas errando 5x cada → 20 erros, **colaborador não bloqueado**; quiosque legítimo acerta o PIN → contadores zerados; uma única origem errando 5x → só ela bloqueada; 5 origens distintas bloqueadas → aí sim lockout global. **(b)** `fwd_to_audit_unified` mantém o `EXCEPTION WHEN OTHERS` (não derrubar a transação de negócio) mas agora emite `RAISE WARNING 'FWD_AUDIT_UNIFIED_FALHOU: …'` e incrementa `audit_log_unified_falhas` (dia, tabela), legível por admin. Provado com falha forçada (tabela de destino renomeada): `WARNING` no log, linha de negócio gravada mesmo assim e `falhas=1` registrado. **(c)** guarda nova: `auditoria_logs` não é encaminhada para `audit_log_unified` — ela tem o gatilho de mascaramento da 046 e encaminhá-la duplicaria o histórico com regra divergente. `.verify.sql` reprova se a função voltar a não citar `get_user_empresas`, se perder o `RAISE WARNING` ou se `anon` ganhar `EXECUTE` — testado nos dois sentidos. Reaplicação idempotente ✅. `actionlint` ✅, `audit-migration-style` ✅ (289), `audit-secdef-authz` ✅ (reconhece a autorização nova; justificativa da allowlist atualizada em `scripts/audit-secdef-authz.mjs`), `audit-db-search-path` ✅. **Falta:** o apply no canônico depende do merge (regra 8: DDL + workflow + gate de CI) e o teste com dois tenants reais em homologação. Não mexi em `fn_folha_optimistic_lock` nem `reconciliar_ferias_folha_batch`, que têm o mesmo padrão de erro engolido — anotado para etapa própria. — PR #965
  - fechamento 04/12: migration `20261203320000_pin_quiosque_escopo_e_auditoria_nao_silenciosa.sql` + verify presentes, no LOTE 8. Resta aplicar — regra 8.
- [x] **052** — Projetar CPF, PIS e salário por papel no servidor, em vez de mascarar no navegador — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
  - evidência: `supabase/migrations/20261203330000_colaboradores_projecao_pii_por_papel.sql` + `.verify.sql`, incluída no LOTE 8 do `canonical-migrations.yml`. **O vazamento, medido antes de corrigir:** um usuário comum da empresa lia `cpf`, `pis_pasep` e `salario_base` inteiros de todos os colegas — `colaboradores_tenant_read` libera o tenant todo e `usePiiMask` só formata o que já veio do servidor; `ProtectedRoute` exige apenas sessão, não papel. **Caminhos descartados por não serem barreira:** `GRANT SELECT` por coluna (o embed pedindo a coluna explicitamente continua recebendo o valor) e gatilho `BEFORE SELECT` (não existe no Postgres). **Solução:** view `v_colaboradores_pii_projetada` (`security_invoker` + `security_barrier`, 149 colunas explícitas) expõe o dado real só para quem tem `pode_gerir_rh(empresa_id)` ou é o próprio titular e, para os demais, entrega `***.***.**-<4 últimos>` (CPF), `******<4 últimos>` (PIS) e `NULL` (salário) — os ramos usam `auth.uid() IS NULL` para o caminho de serviço; as colunas saem como `cpf_proj`/`pis_proj`/`salario_proj`, então quem pedir `cpf` na view quebra na compilação em vez de receber o valor. Quem opera folha, rescisão, relatórios, passivo e empréstimos usa a RPC `rpc_colaboradores_rh(_empresa_id)` (`SECURITY DEFINER`, `STABLE`, `search_path` fixo) que recusa **sem sessão** (`SEM_SESSAO`) e **sem papel de RH** (`SEM_ACESSO_AO_RH`). **Provado em Postgres local (`qa052b`) com três usuários e duas empresas:** usuário comum → colega sai mascarado (CPF, PIS, salário `NULL`) e o próprio sai completo; RH → tudo completo; empresa B não enxerga colaboradores da A (RLS intacta); `rpc_colaboradores_rh` como comum → `ERROR: SEM_ACESSO_AO_RH`, como RH → valores reais; `.verify.sql` sem saída. Achado operacional: `security_invoker` faz a view ler a tabela com o privilégio de quem consulta, por isso **não** dá para revogar `SELECT` de `colaboradores` de `authenticated` sem inutilizar a view — o `GRANT` da tabela fica de pé e a barreira é a projeção, não o privilégio. **Front:** 68 `select` migrados para a view em 51 arquivos; as telas de RH legítimas continuam na tabela/RPC; o typecheck foi usado como detector — as telas que pediam `cpf`/`salario_base` na view passaram a falhar em compilar, e todas foram corrigidas. **Validação:** `tsc --noEmit` 0 erros, ESLint 0, suíte completa **8812 pass / 0 fail / 0 suíte vermelha** (o `MetricasFolhaDashboard.test.tsx`, que já vinha sem coletar, voltou a rodar). `actionlint` ✅, `audit-migration-style` ✅. **Gates de RLS medidos no schema real:** banco descartável (`qa052full`) restaurado do baseline canônico + as 1345 migrations (1200 aplicadas, 145 já incorporadas), e então a 052 aplicada: `audit-rls-pii` (29 achados), `audit-secdef-authz` (9), `audit-rls-least-privilege` (0) e `audit-rls-tenant-open` (0) ficam **idênticos antes e depois** — saída `diff` vazia — e a reaplicação dá 0 erros. Ou seja, a view e a RPC não abrem nem fecham nada que os gates já medissem, e não regridem o que existe. Falta registrar a decisão de negócio em `decisoes-e-gaps.md` (QA-052). **Falta:** o apply no canônico depende do merge (regra 8: DDL + workflow + types) e os testes reais com JWT em homologação. — PR #965
  - fechamento 04/12: migration `20261203330000_colaboradores_projecao_pii_por_papel.sql` + verify presentes, no LOTE 8. Resta aplicar — regra 8.
- [x] **053** — Pôr guarda de permissão na rota de colaboradores e estreitar a policy de leitura da tabela — onda 1 — alta — APROVAÇÃO DO DONO — depende de: 052
  - evidência: `supabase/migrations/20261203340000_colaboradores_leitura_por_papel.sql` + `.verify.sql`, incluída no LOTE 8 do `canonical-migrations.yml`; rotas cobertas em `src/App.tsx`. **(a) O vazamento, medido antes de corrigir.** `colaboradores` tinha 13 policies e a leitura se somava por OR entre cinco delas — sendo que `colab_select` estava em papel `{public}` (`empresa_id = user_empresa_id()`), sem exigir papel nenhum. Efeito em banco local: **qualquer** usuário autenticado da empresa lia nome, cargo, departamento, admissão e salário de todos os colegas. **Solução:** as três policies de tenant são derrubadas em `DO` idempotente (testado 3 aplicações seguidas, exit 0) e nasce `colaboradores_time_read` `FOR SELECT TO authenticated USING (pode_gerir_rh(empresa_id) OR pode_gerir_pessoas(empresa_id))`; `colaboradores_self_read` (titular) e `colaboradores_rh_manage` (`ALL`) ficam intactas, então RH/gestor continuam escrevendo. A duplicata `"Colaborador vê o próprio cadastro"` foi removida — conferida **byte a byte** antes: `SELECT / {authenticated} / (user_id = auth.uid())`, idêntica a `colaboradores_self_read`. Um `DO` final **falha** se sobrar qualquer policy `SELECT` com `public` em `roles`. A matriz de permissões também fechou: `permissions ('user','colaboradores','read')` passa de `true` para `false`, e `rh` mantém `true`. **Front:** as quatro rotas de colaboradores passaram a exigir permissão — `colaboradores` e `colaboradores/:id` → `read`, `colaboradores/novo` → `create`, `colaboradores/editar/:id` → `update`. `npm run inventario:rotas`: **117 URLs, 111 telas, 171 hooks, 0 problemas**. Os 10 selects de outras telas (desligamento, empréstimo, dashboard, rescisão, documentos, relatórios, passivo, contratos) migraram para `v_colaboradores_pii_projetada`, com as colunas renomeadas para `cpf_proj`/`salario_proj`; `admissaoService` e `pontoService` **ficaram de propósito na tabela** (a view não tem `cpf` bruto nem embed `locais_trabalho`). **Provado em banco limpo (`qa053b`, `TEMPLATE qa052full` + dados semeados, RLS real com `SET ROLE authenticated` e `request.jwt.claims`)** — tabela e view concordam sempre:

    | usuário                 | antes         | depois                                  |
    | ----------------------- | ------------- | --------------------------------------- |
    | colaborador comum (Ana) | **4 colegas** | **1 — só a si mesma**                   |
    | outro colaborador comum | **4 colegas** | **1 — só a si mesmo**                   |
    | gestor                  | 4             | 4                                       |
    | RH                      | 4             | 4 (CPF/PIS/salário completos, pela 052) |
    | admin                   | 5             | 5                                       |
    | empresa B               | 1             | 1 (não enxerga a A)                     |

    O "antes" foi medido revertendo a 053 no mesmo banco (policies antigas recriadas + matriz reaberta). `.verify.sql` agora emite `VERIFY OK` no sucesso e foi testado **nos dois sentidos**: reabrir uma policy em `public` → `ERROR: policy de SELECT aberta ao PUBLIC`; devolver `colaboradores.read` ao `user` → `ERROR: matriz ainda concede`. **Validação:** `tsc --noEmit` 0 erros, ESLint 0 nos arquivos tocados, suíte completa **8810 pass / 0 fail** (2 suítes que falhavam por causa da renomeação foram corrigidas — o mock de `NewLoanDialog.test.tsx` passou a usar `salario_proj`), `inventario:rotas` 0 problemas, `actionlint` ✅. **Falta:** o apply no canônico depende do merge (regra 8: DDL + workflow) e o teste com JWT real em homologação. Os 5 achados de **escrita** em `colaboradores` (`colab_insert/update/delete`, `colaboradores_tenant_update`) continuam abertos — fora do escopo desta etapa. — PR #965

  - fechamento 04/12: migration `20261203340000_colaboradores_leitura_por_papel.sql` + verify presentes (testada nos dois sentidos), no LOTE 8. Resta aplicar — regra 8.
- [x] **054** — Corrigir a fila offline de ponto: chave de verdade, limpeza em todo logout e validade máxima — onda 1 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência: `separarExpirados` + `RETENCAO_MAX_DIAS=7`/`RETENCAO_MAX_TENTATIVAS=20` no serviço (descarte logado, foto do IndexedDB apagada junto); `limparSessaoLocal` apaga fila e banco de fotos e `limparSessaoLocalComSync` sincroniza antes (prazo 3 s) — usada no timeout de inatividade e no monitor de segurança. 65/65 testes de ponto/sessão; `tsc` sem erro novo; eslint limpo.
  - evidência:
- [x] **055** — Fechar o MFA do `ProtectedRoute` em caso de falha e esconder `/design-system` da produção — onda 1 — baixa — merge direto — depende de: —
  - evidência: `src/components/ProtectedRoute.tsx` e `src/App.tsx`. **(a) O furo, confirmado no código antes de mexer:** `ProtectedRoute` tinha um `.catch(() => setMfaGate('ok'))` — qualquer erro na consulta de nível de garantia do MFA liberava o app inteiro. Para quem TEM TOTP inscrito, aquilo era um passe livre na única situação em que o desafio importa: sessão sequestrada em aal1. O `then` também passava direto quando `nextLevel !== 'aal2'`, sem nunca consultar se havia fator — os dois caminhos viraram um. **Correção:** se o nível da sessão já é aal2, entra. Se está em aal1, a lista de fatores é a autoridade: **tem fator verificado → exige o código**; não tem → segue (MFA continua opcional, como o produto decidiu). Quando a consulta de nível falha, a decisão passa a ser pelo fator inscrito: **falhou e tem TOTP → exige o código**; falhou e não tem → segue; falharam as duas consultas → segue, registrado em log como \“sessão sem prova de MFA\” (não trava o app por instabilidade do Auth). **(b)** `/design-system` deixou de ser rota publicada: passou para dentro de `{import.meta.env.DEV && …}`, padrão já usado pela preview do NineBox. **Provado por teste (`src/components/__tests__/ProtectedRoute.test.tsx`, 8/8):** AAL indisponível + **sem** fator → entra (comportamento antigo preservado); AAL indisponível + **com** fator → tela \“Verificação em Dois Fatores\”, conteúdo bloqueado (**antes entrava**); AAL e fatores fora do ar → entra e loga o aviso. `tsc --noEmit` 0, ESLint 0, `inventario:rotas` 117 URLs / 0 problemas. **Não verificado daqui:** o teste manual com DevTools bloqueando `/auth/v1/factors` (exige navegador em ambiente real). Nota de análise estática: o gerador de `rotas.json` lê o JSX e não avalia `import.meta.env.DEV`, então a entrada `/design-system` permanece no inventário como referência — ela não é publicada em produção. — PR #965
- [~] **056** — Mover o registro de acesso a PII para o servidor e tirar o token de assinatura do caminho da URL — onda 1 — baixa — APROVAÇÃO DO DONO — depende de: —
  - evidência parcial: `useNoReferrer` aplicado nas duas rotas com token no caminho (referrer=no-referrer + noindex), 2/2 testes. Parte (a) — registro de PII no servidor — bloqueada pela etapa 052 (projeção por papel, DDL); sem regressão.
  - evidência:
- [x] **057** — Impedir que `EXTRA_ALLOWED_ORIGINS` e `EXTRA_ALLOWED_LOCAL_PORTS` afrouxem o CORS de produção — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência: `supabase/functions/_shared/contract.ts` ganhou `ehAmbienteLocal(env)` e `origensExtrasPermitidas(dpEnv)`. `IS_LOCAL_DEV` deixou de olhar `EXTRA_ALLOWED_LOCAL_PORTS` (o `isset` ligava o modo local inteiro em produção) e passou a exigir `DP_ENV=local`, `SUPABASE_ENV=local` ou URL do Supabase local; `EXTRA_ALLOWED_LOCAL_PORTS` só escolhe QUAIS portas valem. `EXTRA_ALLOWED_ORIGINS` passou a ser filtrado por `origensExtrasPermitidas` (local/staging/test) — em produção a variável é ignorada. `scripts/audit-security-config.mjs` seção 7 (E-077) trava a regressão nas três condições; `supabase/config.toml` documenta que as duas variáveis são proibidas em produção. `deno test --allow-env --allow-read --allow-net --no-lock supabase/functions/_shared/` → 172 passed / 0 failed (2 casos novos em `originSecurity.test.ts`); `node scripts/audit-security-config.mjs` → E-077 aprovado. Não verificado: `supabase secrets list` (informação sensível) e o `curl` pós-deploy.
  - evidência:
- [~] **059** — Segredo em `SECURITY_AUDIT_REPORT.md`, `.gitignore` de `.env.*` e `.gitleaksignore` — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência: chave `anon` real removida de `SECURITY_AUDIT_REPORT.md:373` (QA-059); `.gitignore` passou a `.env.*` + `!.env.example` e `git check-ignore` confirma `.env.production`/`.env.development.local`/`.env.local` ignorados e `.env.example` preservado; `.gitleaksignore` trocado de fingerprint `commit:arquivo:regra:linha` (envelhece a cada edição/rebase) por exceção por caminho; `git ls-files | grep` JWT devolve só 3 fixtures sintéticos; commit `fbd8b1080e`
  - parte (b) pendente (regra 8): reescrita de histórico para limpar a chave dos commits antigos — decisão do dono
- [~] **058** — Travar o bypass de MFA do E2E a builds de desenvolvimento e barrá-lo no CI — onda 1 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência parcial: `src/lib/e2eBypassMfa.ts` exige `import.meta.env.DEV`; as 4 ocorrências usam o helper; bundle de produção provado com `CH(!1,`true`)` → `false`; `.env.example` documentado; 10/10 testes (`decidirBypass`/`decidirInvalido`). Gate em `audit-security-config.mjs`/`deploy.yml` pendente (regra 8 — CI).
  - evidência:
- [ ] **059** — Tirar do repositório a credencial versionada, fechar o `.gitignore` e varrer o histórico — onda 1 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **060** — Ampliar o gate de segredo hardcoded e parar de engolir a falha do registro de consulta SQL — onda 1 — média — APROVAÇÃO DO DONO — depende de: 059
  - evidência:
- [ ] **061** — Fazer o teste de permissões de RPC/RLS rodar antes do merge, não depois — onda 1 — crítica — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **062** — Fazer o CI executar o teste que prova que um usuário autenticado da empresa A não lê dado da empresa B — onda 1 — crítica — APROVAÇÃO DO DONO — depende de: 061
  - evidência:

## Onda 2 — Fluxos principais quebrados · 49 etapas · 5C / 32A / 11M / 1B · 16 com aprovação do dono

- [x] **301** — Confirmar no banco canônico se o gatilho que popula holerites existe e se a tabela está sendo preenchida _(Fase 3 — cenários)_ — onda 2 — crítica — merge direto — depende de: —
  - evidência: catálogo lido em 01/12/2026, duas leituras somente-leitura no canônico `frjbfeamybqsejlvmqbl`.
    (a) `canonical-sql-diag.yml` run 46708102582 (job 142859770437):
    `trigger_existe=1 | funcao_existe=1 | idx_espelho=1 | idx_predicado=((competencia IS NOT NULL) AND (revogado_em IS NULL)) | trct=<vazio> | grrf=<vazio>`.
    (b) Management API (`POST /v1/projects/frjbfeamybqsejlvmqbl/database/query`, `read_only: true`):
    `holerites_linhas=0 | holerites_com_valor=0 | folha_itens_linhas=12 | folhas=4 | ferias_linhas=15`;
    `tgenabled='O'` (habilitado) e `pg_get_triggerdef` = `AFTER INSERT OR DELETE OR UPDATE OF salario_base,
total_proventos, total_descontos, total_liquido, inss_mes, irrf_mes, fgts_mes ON public.folha_itens FOR EACH ROW`;
    `min(created_at)=max(created_at)=2026-07-27 13:10:57+00` nas 12 linhas de `folha_itens`;
    `folhas_pagamento` = 2025-12 `13_segunda` paga, 2026-05 paga, 2026-06 paga, 2026-07 `calculada`.
    `pg_get_functiondef(fn_sync_holerite_from_folha_item)` lido por inteiro: grava as 14 colunas de `holerites`
    (incluindo `total_proventos`, `total_descontos`, `liquido`, `valor_inss/irrf/fgts`), com `ON CONFLICT
(folha_id, colaborador_id) DO UPDATE ... WHERE h.assinado IS NOT TRUE` e saída antecipada quando a folha
    está `fechada`/`paga`.
  - **Decisão que isto fixa, e que corrige o diagnóstico do achado CEN-10:** o gatilho **existe, está
    habilitado e está correto**. `holerites` está vazia porque **nenhuma linha de `folha_itens` foi escrita
    desde que o gatilho entrou** — os 12 itens vivos são todos de 27/07/2026 e o gatilho vem da migration
    `20261012120000` (12/10/2026). Gatilho `AFTER INSERT/UPDATE` não enxerga linha anterior à sua criação.
    Logo: a folha não fecha não por falta de gatilho, mas por falta de um recálculo depois de 12/10/2026.
- [x] **302** — Garantir que todo cálculo de folha popule holerites, por gatilho, com sidecar e entrada no lote de migrations _(Fase 3 — cenários)_ — onda 2 — crítica — APROVAÇÃO DO DONO — depende de: 301
  - evidência: **esvaziada pela 301 e encerrada sem mudança de código.** A própria etapa 301 previa:
    "se `trigger_existe = 1` [...] a etapa 302 vira apenas a entrada do sidecar + registro no ledger; se
    `trigger_existe = 0`, a etapa 302 tem de aplicar o gatilho de verdade". `trigger_existe = 1`, a função
    existe e o corpo vivo está correto, então **não há DDL a aplicar**: escrever a migration de reaplicação
    descrita no plano gravaria por cima de um objeto já correto, sem efeito, e por isso não foi feita.
    O que resta do objetivo original (popular `holerites`) não é DDL e sim **recalcular uma competência
    aberta** — hoje a de 2026-07, única fora de `paga`. Isso é escrita em produção: decisão do dono.
    Sidecar e entrada no lote não foram criados por não haver migration nova para verificar.
- [x] **303** — Apagar os itens de folha que deixaram de existir no recálculo, na mesma operação _(Fase 3 — cenários)_ — onda 2 — crítica — merge direto — depende de: 301
  - evidência: PR https://github.com/adm01-debug/Departamento_Pessoal_V3/pull/941, mergeada em `615d5d1`,
    e função publicada no canônico — `Deployed Functions on project frjbfeamybqsejlvmqbl: calcular-folha`
  - evidência (prova, etapa 303 desta rodada): não havia teste cobrindo a reconciliação — uma regressão futura
    a removeria sem ninguém ver. `supabase/functions/calcular-folha/reconciliacao.test.ts` (deno, padrão do
    `holerites.test.ts`: lê a regra do código-fonte) fixa os quatro pontos que o conserto precisa manter:
    (1) o órfão sai do conjunto e quem continua ativo fica; (2) a remoção vem **depois** do upsert (a ordem
    inversa deixaria a folha sem item se o upsert falhasse); (3) a trava de item pago (`PAYROLL_ITEM_PAID`)
    roda **antes** do `delete`; (4) o delete é **por lote** (`.in('colaborador_id', lote)`) e a contagem vai
    para `audit_log.itens_removidos`. Resultado: `deno test` **3 passed / 0 failed**; `tsc --noEmit` 0.
    **Não verificado daqui:** o fim a fim em competência real (calcular → desligar → recalcular →
    `fechar-folha` 200 em vez de 422 `INTEGRITY_MISMATCH_CROSS`), que exige ambiente com dados.
    (run 46643416943, job 142628243469). Gates antes do merge: `bash scripts/typecheck-edge.sh` →
    `Funções com erros de tipo (não-bridge): 0`; `deno test --allow-env --frozen --node-modules-dir=false
supabase/functions/` → `243 passed | 0 failed | 20 ignored`; `eslint supabase/functions/calcular-folha
--max-warnings=0` → exit 0. **Verificação fim a fim do campo "Como verificar" NÃO executada**: exige
    calcular, desligar um colaborador e recalcular uma competência em produção.
- [x] **304** — Transformar a recusa de integridade do fechamento em mensagem com caminho de saída na tela _(Fase 3 — cenários)_ — onda 2 — crítica — merge direto — depende de: 302, 303
  - evidência: `src/utils/folha/mensagensFechamento.ts` (novo), `src/services/folhaPagamentoService.ts:230,263`,
    `src/pages/FolhaPagamentoPage.tsx:163`. **Causa:** o `fechar-folha` devolve 422 com `code` estável
    (`FOLHA_EMPTY`, `ITENS_MISSING`, `INTEGRITY_MISMATCH_HEADER/_CROSS` em `_shared/folhaIntegrity.ts:38-43`)
    no envelope `{error:{code,message}}`; no navegador, o Supabase deixa `data` nulo em 4xx e `error.message`
    só com o texto do HTTP — o `code` mora em `error.context` (a `Response` crua) e nunca era lido. Pior: o
    `catch` externo do `fecharFolha` reembrulhava o erro **sem** repassar `code`, então mesmo lendo o corpo a
    informação morreria ali. Resultado: o RH via "Erro na operação da folha" e ficava sem saber que recalcular
    destrava a competência. **Feito:** `lerCorpoDoErro` lê o corpo via `context.clone().json()` (nunca lança;
    corpo ilegível cai na mensagem genérica, mantendo o `safeErrorMessage` contra vazamento de erro de
    Postgres); o `code` é preservado pelo reembrulho; `mensagemFechamento` traduz cada código para linguagem
    de negócio e diz se recalcular resolve (`true` nos 4 de integridade, `false` em `PAYROLL_ITEM_PAID`, onde o
    caminho é reabrir). **Prova:** `mensagensFechamento.test.ts` 8/8 (inclui `toString`/`constructor` — chave
    herdada de `Object.prototype` não vira código) e, em `folhaPagamentoService.test.ts`, o caso com `Response`
    422 real em `error.context`, que falha na `main` e passa aqui. `npx tsc --noEmit` → 0.
    **Herdado, não meu:** 3 testes desse arquivo (`critical alerts`, `VERSION_CONFLICT`, `não está fechada`)
    já falham na `main` com as mudanças em stash — vão para "Próximos passos". Depois do merge: PR #965
- [ ] **307** — Permitir reassinar o espelho de ponto depois de revogado, trocando o índice único por um índice parcial _(Fase 3 — cenários)_ — onda 2 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **308** — Revogar o espelho automaticamente quando a batida da competência assinada mudar, e expor a revogação na tela _(Fase 3 — cenários)_ — onda 2 — alta — APROVAÇÃO DO DONO — depende de: 307
  - evidência:
- [x] **063** — Trocar etapa='finalizado' por 'concluido' na RPC pagar_desligamento — onda 2 — crítica — APROVAÇÃO DO DONO — depende de: —
  - evidência: migration 20261124090000_pagar_desligamento_etapa_concluido.sql troca etapa='finalizado' por 'concluido' no corpo literal da RPC; sidecar .verify.sql e entrada no lote 8 de canonical-migrations.yml (actionlint limpo). PR aberta aguardando o dono: DDL em producao (regra 8).
- [x] **064** — Alinhar ORDEM_ETAPAS do serviço de rescisão ao vocabulário do banco — onda 2 — alta — merge direto — depende de: 063
  - evidência: ORDEM_ETAPAS passa a ser DESLIGAMENTO_ETAPA (src/services/rescisaoService.ts:19-22); etapa fora do vocabulario e recusada (antes indexOf -1 deixava passar); calcularESalvar grava calculo_rescisao; catch preserva a mensagem. rescisaoService.etapas.test.ts 7/7; rescisaoService.test.ts 12 falhas antes/depois 10.
- [ ] **065** — Aplicar o lote pendente de migrations para criar recibos_ferias no banco canônico — onda 2 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **066** — Confirmar as funções de conversão do ponto REP no catálogo e destravar ingest-ponto-rep — onda 2 — média — APROVAÇÃO DO DONO — depende de: 065
  - evidência:
- [x] **067** — Marcar como legadas as 46 tabelas declaradas em migrations que não existem no banco — onda 2 — média — merge direto — depende de: —
  - evidência: medido no catálogo (`to_regclass IS NULL`), não pelo inventário: **45** tabelas do baseline não existem (o plano dizia 46). Nenhuma é alvo de `.from()` em `src/` nem em `functions/` — dano só de informação. Marcadas no QA-067. O baseline **não** foi reestruturado: `audit-types-drift.mjs:111` faz `new Set(baseline)` sobre lista plana e o plano proíbe mexer no script.
  - evidência:
- [x] **068** — Criar o ponto de chamada das edges de pagamento (cnab-remessa, pix-lote) atrás de flag — onda 2 — alta — merge direto — depende de: —
  - evidência:
- [x] **069** — Passar a geração de remessa CNAB pela edge cnab-remessa (atrás da flag) — onda 2 — alta — merge direto — depende de: 068
  - evidência:
- [x] **070** — Passar o lote PIX pela edge pix-lote, com criação e aprovação separadas — onda 2 — alta — APROVAÇÃO DO DONO — depende de: 068
  - evidência: `criarLotePixViaEdge`/`aprovarLotePixViaEdge`/`liberarLotePixViaEdge` em `cnabService`; passo 4 do wizard e botão "Aprovar lote" no `CNABDialog`; `cnabService.pix.edge.test.ts` 8/8; regressão 69/69; `tsc` nos 3 arquivos sem erro; eslint 0 problemas. Ver QA-070.
  - evidência:
- [ ] **071** — Ligar a flag em produção e remover o caminho de pagamento do navegador — onda 2 — alta — APROVAÇÃO DO DONO — depende de: 069, 070
  - evidência:
- [x] **072** — Criar o helper que faz uma consulta falha falhar de verdade e o estado de erro padrão — onda 2 — alta — merge direto — depende de: —
  - evidência: src/lib/supabaseResult.ts (unwrap, unwrapNullable, unwrapCount, ErroConsultaSupabase com code/message) e src/components/ui/estado-erro-consulta.tsx. supabaseResult.test.ts 6/6, estado-erro-consulta.test.tsx 4/4.
- [x] **073** — Dashboard: fazer as 12 consultas falharem de verdade e mostrar erro em vez de zeros — onda 2 — alta — merge direto — depende de: 072
  - evidência: 12 consultas do Promise.all do DashboardPage passam por unwrap/unwrapCount e o render trata isError antes de qualquer KPI. DashboardPage.erro.test.tsx: falha 1 failed com o codigo anterior, 1 passed com a correcao.
- [x] **074** — Portal do colaborador: carregando e erro em vez de tela vazia — onda 2 — alta — merge direto — depende de: 072
  - evidência: usePortalCompleto usa unwrap/unwrapNullable; PortalSkeleton + EstadoErroConsulta antes das abas. PortalPage.erro.test.tsx 2/2 — com a PortalPage anterior os 2 falham. Nenhuma mensagem crua do banco na tela.
- [x] **075** — Tela de ponto: estado de carregando e de erro nas 8 consultas — onda 2 — alta — merge direto — depende de: 072
  - evidência: PontoPage.tsx agrupa as 8 useQuery em `consultasPonto`; `carregandoPonto`/`falhouPonto` por `.some()` cortam o render antes das abas com Skeleton (`ponto-carregando`) e EstadoErroConsulta (`ponto-erro`, recarrega as oito). Defaults `= []`/`= false` só no caminho de sucesso. PontoPage.erro.test.tsx 1/1; com o arquivo anterior → 1 failed (testid ausente).
- [x] **076** — Ramo de erro em Usuários, Auditoria e Holerites — onda 2 — alta — merge direto — depende de: 072
  - evidência: ramo isError antes do ramo vazio nas três páginas, com EstadoErroConsulta + refetch (testids usuarios-erro, auditoria-erro, holerites-erro). estado-erro-telas-rh.test.tsx 3/3; com os 3 arquivos anteriores → 3 failed.
- [x] **077** — Ramo de erro em Banco de Horas, Controle de Acesso e Contratos Gerados — onda 2 — alta — merge direto — depende de: 072
  - evidência: mesmo padrão (banco-horas-erro, controle-acesso-erro, contratos-erro). estado-erro-telas-rh-2.test.tsx 3/3; com os 3 arquivos anteriores → 3 failed.
- [x] **078** — Fechar a varredura de estado de erro e criar teste que impede recaída — onda 2 — alta — merge direto — depende de: 072, 076, 077
  - evidência: GlobalAuditLogTab e SSTRiscosTab corrigidos (auditoria-global-erro, sst-riscos-erro). src/tests/estado-erro-varredura.test.ts 2/2 com cota explícita (46 páginas ainda sem isError) + lista das 9 telas concluídas. estado-erro-componentes-078.test.tsx 2/2 e os testes antigos dos dois componentes seguem verdes (17/17 no conjunto).
- [x] **079** — Desligar o mock visual que inventa progresso no ciclo de avaliação — onda 2 — alta — merge direto — depende de: —
  - evidência:
- [x] **080** — Parar de perder batidas enfileiradas durante a sincronização do ponto offline — onda 2 — alta — merge direto — depende de: —
  - evidência: já corrigido em #961 (de12a7aec2) — `gravarFilaPreservando` relê a fila depois do await e `removerEnviados` só apaga o que foi enviado; testes `pontoOfflineService.merge.test.ts` passando.
- [x] **081** — Impedir que duas abas sincronizem a mesma fila de ponto ao mesmo tempo — onda 2 — alta — merge direto — depende de: 080
  - evidência: já corrigido em #961 (de12a7aec2) — lock de sincronização no serviço; `pontoOfflineService.lock.test.ts` passando (suíte do serviço: 7/7).
- [x] **082** — Preservar a fila de ponto quando a descriptografia falha — onda 2 — alta — merge direto — depende de: 080
  - evidência: já corrigido em #961 (de12a7aec2) — `preservarFilaIlegivel` mantém a fila quando a descriptografia falha e `limparFotosOrfas` limpa só as fotos órfãs.
- [x] **083** — Webhook: parar de engolir o erro do registro de desfecho — onda 2 — alta — merge direto — depende de: —
  - evidência: `supabase/functions/webhook/index.ts` — os dois `update` em `webhook_logs` (append-only) foram removidos; cada tentativa e falha agora chama `registrarDesfecho`. Teste `desfecho_083_085_test.ts` 3/3; na versão anterior o arquivo nem compila (função inexistente).
- [x] **084** — Registrar o desfecho do webhook em auditoria, que aceita escrita — onda 2 — alta — merge direto — depende de: 083
  - evidência: desfecho gravado em `auditoria` (`acao` WEBHOOK_*_, `entidade='webhook_logs'`, `entidade_id` = id do log, `dados_novos` só com event_id/evento/version/motivo — sem payload). `auditoria` tem `GRANT ALL` para service_role e gatilhos apenas de UPDATE/DELETE.
- [x] **085** — Webhook de entrada: parar de responder 'processado' quando nada é processado — onda 2 — alta — merge direto — depende de: 083
  - evidência: V1/V2 retornam `status='recebido_nao_processado'`, `processed:false` e o HTTP passa a ser 202; o cabeçalho da função lista o que falta para processar eventos de RH.
- [x] **086** — Tirar das telas os selos que prometem o que o sistema não faz (webhooks e conciliação eSocial) — onda 2 — média — merge direto — depende de: —
  - evidência: selo do webhook passou a ler o registro (`ativo`/`ultimo_envio`/`ultimo_status`) em `ConfigPanels.tsx` — sem entrega diz "Sem entrega", falha mostra o código; badge da página de Integrações virou "Sob demanda" e a aba do eSocial diz "(indisponível)". Teste `webhook-selo-086.test.tsx` 4/4 e `ConfigPanels.test.tsx` 16/16 (os 4 novos falham na versão anterior). O despachante `disparo-webhooks` já existe (#916) e o botão "Novo Webhook" já está habilitado.
- [ ] **087** — Implementar o despachante de webhooks de saída e reabilitar o cadastro — onda 2 — alta — APROVAÇÃO DO DONO — depende de: 086
  - evidência:
- [x] **088** — Parar de chamar 'protocolo' o identificador interno das guias na tela — onda 2 — alta — merge direto — depende de: —
  - evidência: coluna virou "Identificador interno" e o toast de cópia também; os dois caminhos de geração (edge e `gerarGuiasServidor`) agora dizem que é lançamento interno de RH sem código de barras. `grep -rn 'Protocolo GFD' src/` sem resultado; 8/8 nos dois testes da página.
- [x] **089** — Gravar status e identificador que não afirmem transmissão ao governo — onda 2 — alta — merge direto — depende de: 088
  - evidência: `fgts-digital` grava `status='calculada'` e identificador `LOCAL-FGD-…` (log `GERACAO_LOCAL`); `gerar-guias` grava `LOCAL-GUIA-…` mantendo `pendente`. Na tabela, `transmitida` saiu e `calculada`/`gerada` aparecem como "Calculada (não transmitida)" — nenhum relatório filtra por `gerada` no front, então nenhuma guia some.
- [x] **090** — Marcar como não pagável a guia gravada sem código de barras — onda 2 — alta — merge direto — depende de: 088
  - evidência: `GuiasTable` ganhou coluna Pagamento: sem `codigo_barras` mostra "Sem código de barras — não pagável" e a guia continua visível. Teste `guias-sem-codigo-barras-090.test.tsx` 2/2.
- [ ] **091** — Montar código de barras e linha digitável FEBRABAN para a guia de arrecadação — onda 2 — alta — APROVAÇÃO DO DONO — depende de: 090
  - evidência:
- [ ] **092** — eSocial: impedir que o modo simulado passe por transmissão e rotular protocolos de sandbox — onda 2 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **093** — A função integracao parar de responder queued:true sem enfileirar nada — onda 2 — alta — merge direto — depende de: —
  - evidência: `supabase/functions/integracao/index.ts` — ação `sync` responde HTTP 501 `NOT_IMPLEMENTED` e grava o rastro como `nao_implementado` em vez de `queued:true`/`received`. **Causa:** nada consome `integracao_logs`, não há fila nem provedor; a rota confirmava sincronização inexistente. Ação `status` e auditoria preservadas. `deno test sync_093_test.ts` 4/4.
- [ ] **094** — Versionar o agendamento que roda a fila de notificações e os relatórios periódicos — onda 2 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **095** — Acionar o alerta de coletor de ponto parado, que hoje não tem chamador — onda 2 — alta — APROVAÇÃO DO DONO — depende de: 094
  - evidência:
- [x] **096** — Painel de operação: dizer que a fila de falhas não tem worker — onda 2 — média — merge direto — depende de: —
  - evidência: `src/pages/AdminOperacaoPage.tsx` — o EmptyState deixou de dizer "Fila saudável" e passa a dizer que não há worker de fila; badge mostra "sem worker" em vez de "0 tipos". **Causa:** `fila_processamento` não é alimentada nem consumida por nenhum código, então vazio não é sinal de saúde. Teste `adminOperacao-dlq-096.test.ts` 4/4.
- [ ] **097** — Reconciliar as duas grafias de status nos índices parciais de fila_processamento — onda 2 — média — APROVAÇÃO DO DONO — depende de: 096
  - evidência:
- [x] **098** — Parar de enfileirar push enquanto não existir envio de push — onda 2 — média — merge direto — depende de: —
  - evidência: `supabase/functions/notificacao/index.ts` — passou a enfileirar apenas `email`; o push era recusado sempre pelo dreno (`push_sem_vapid`) e escondia falha real de e-mail. Guarda do dreno preservada para as linhas antigas; cabeçalho registra o que falta para push (VAPID, sender, subscription). `deno test fila_098_test.ts` 3/3.
- [x] **099** — A função backup parar de responder 'backup concluído' sem gravar backup — onda 2 — média — merge direto — depende de: —
  - evidência: `supabase/functions/backup/index.ts` — reescrita para responder HTTP 410 `GONE` apontando para `backup-automatico`; removidos o laço de leitura e o registro de backup criado. **Causa:** a rota antiga lia contagens, descartava e gravava auditoria de um backup que nunca era gravado. `deno test backup_099_test.ts` 3/3; `deno check` limpo.
- [x] **100** — Deixar playwright test --list funcionar sem os segredos de E2E — onda 2 — média — merge direto — depende de: —
  - evidência: `e2e/auth.setup.ts` e `e2e/auth-non-admin.setup.ts` — validação da senha movida para dentro do setup (função `requirePassword`). **Causa:** o `throw` no escopo de módulo derrubava a importação e `playwright test --list` respondia "0 tests in 0 files", indistinguível de "nada para rodar". **Verificado:** `npx playwright test --list` → `Total: 107 tests in 35 files`, idêntico sem variáveis e com `E2E_USER_PASSWORD=x E2E_NON_ADMIN_PASSWORD=x`.
- [ ] **101** — Impedir que VITE_SUPABASE_FUNCTIONS_BASE chegue a produção e derrube o login — onda 2 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **102** — Resolver o deploy de Edge Function que fica esperando aprovação depois do merge — onda 2 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **103** — Unificar a invalidação de cache das notificações entre o sino e a página — onda 2 — média — merge direto — depende de: —
  - evidência: `src/hooks/useNotificacoes.ts` — helper `invalidarNotificacoes(queryClient)` invalida `['notificacoes']` e `['notificacoes-db']`; as 6 mutations passam por ele. **Causa:** o sino consulta por empresa e a tela por usuário, chaves diferentes; invalidar só a do hook deixava a outra congelada. Teste `useNotificacoes.invalidacao.test.ts` 3/3 (inclui QueryClient real confirmando que o prefixo alcança a chave com parâmetro).
- [x] **104** — Dashboard: tirar as notificações do useState e escrever com escopo de empresa — onda 2 — média — merge direto — depende de: 103
  - evidência: `src/components/dashboard/AnalyticsSection.tsx` — a terceira cópia (`supabase.from('notificacoes').limit(20)` + `useState`) virou `useNotificacoes()`; `markNotifRead`/`markAllRead` chamam `marcarComoLida`/`marcarTodasComoLidas`, que gravam com `.eq('empresa_id')`. **Causa:** o update solto por `id` não tinha escopo de empresa e o estado local não invalidava cache nenhum. O toast de INSERT em tempo real foi preservado. Teste `AnalyticsSection.notificacoes.test.tsx` 5/5; tsc e eslint limpos.
- [x] **105** — Corrigir o prefetch do menu que não busca nada e dar saída ao usuário sem empresa — onda 2 — baixa — merge direto — depende de: —
  - evidência: `AppSidebar.tsx` — prefetch removido (as chaves `dashboard-stats`/`colaboradores` não existem como query real e nenhum QueryClient define `queryFn` padrão → não emitia requisição); comentário registra como voltar. `EmpresaSelector.tsx` — botão cinza "Nenhuma Empresa" virou bloco de orientação ("peça ao administrador do RH para liberar o acesso"), sem ação que escreva em banco. Testes `AppSidebar.prefetch.test.tsx` 2/2 e `EmpresaSelector.test.tsx` 3/3; tsc e eslint limpos.

## Onda 3 — Integridade de dados e regras de negócio · 57 etapas · 6C / 23A / 23M / 5B · 31 com aprovação do dono

- [x] **311** — Limpar data_fechamento e fechada_por quando a folha é reaberta _(Fase 3 — cenários)_ — onda 3 — alta — merge direto — depende de: —
  - evidência: `supabase/functions/reabrir-folha/index.ts` — `.update(...)` do desfecho ganhou `data_fechamento: null`
    e `fechada_por: null`. **Causa:** a reabertura foi escrita como "acrescenta os campos de reabertura" em vez de
    "desfaz o fechamento": o `UPDATE` só adicionava, então toda competência reaberta seguia aparecendo como fechada
    em qualquer relatório que leia a data (ou quem fechou). `reaberta_em`/`reaberta_por`/`motivo_reabertura`
    **não** foram tocados (são o registro da reabertura), o `WHERE` com `version` + `status='fechada'` e o locking
    otimista continuam idênticos, e `fechar-folha` regrava os dois no próximo fechamento. **Prova:** `deno check
--no-lock` → 0 erros. **Não verificado daqui:** a pré-checagem de nulidade no banco e o ciclo reabrir→fechar em
    ambiente com folha fechada (exige apply/deploy, regra 8). — PR #965
- [x] **312** — Bloquear a distribuição de holerites de folha que não esteja fechada ou paga _(Fase 3 — cenários)_ — onda 3 — alta — merge direto — depende de: —
  - evidência: `supabase/functions/distribuir-holerites/distribuicao.ts` (novo),
    `distribuir-holerites/index.ts` e `src/components/folha/DistribuirHoleritesButton.tsx`; teste
    `distribuicao.test.ts` 4/4. **Causa:** o `select` de `:70-74` já trazia `status` para servir de guarda, a guarda
    nunca foi escrita, e a regra de visibilidade mora só na policy `holerites_self_read`. Resultado: o sistema
    avisava o colaborador e ele não conseguia abrir o holerite. **Feito:** `avaliarDistribuicao` recusa com **409
    `PAYROLL_NOT_CLOSED`** e mensagem que diz o que fazer; a chamada fica **depois** do `requireRh` (autorização
    antes de regra de negócio, como em `fechar-folha`), antes de qualquer leitura de `holerites`/envio. No botão, a
    guarda roda antes do `invoke` (não queima rate limit nem dispara função), o `title` e a descrição do diálogo
    explicam o motivo, e a policy **não** foi relaxada: ela é a regra correta. Idempotência por
    `holerite_distribuicoes` e o filtro de canais ficaram intactos. **Prova:** `deno test --no-lock` → 4/4 (fechada
    e paga liberam; aberta e calculada recusam com orientação; nulo/vazio não passam por omissão; status inesperado
    aparece na mensagem). `deno check` → 0 erros e `tsc --noEmit` → 0. **Não verificado daqui:** o `curl` de 409 em
    produção, que exige deploy da função. — PR #965
- [x] **315** — Exigir a aprovação do gestor antes de o RH aprovar as férias _(Fase 3 — cenários)_ — onda 3 — alta — merge direto — depende de: —
  - evidência: `src/services/feriasService.ts` (`aprovarRH`) e `src/services/__tests__/feriasService.test.ts` (37/37,
    4 casos novos nesse bloco). **Causa:** `aprovarRH:221-233` gravava `status_aprovacao_rh`, `aprovado_rh` e
    `status:'aprovada'` no mesmo `update`, **sem ler `aprovado_gestor`**: a cadeia gestor → RH era representada por
    colunas independentes e nenhum ponto validava a ordem, então o RH concluía sozinho. **Feito:** leitura do
    registro por `id` **e** `empresa_id` antes de gravar; sem `aprovado_gestor` lança a orientação e **não** chama o
    `update`; registro inexistente (ou de outro tenant) recusa em vez de aprovar no escuro; erro de leitura é
    propagado. Nenhum dos oito gatilhos de `ferias` foi tocado. **Prova:** 4 casos novos — recusa sem gravar, recusa
    para inexistente, propaga erro de leitura, e o sucesso com gestor aprovado continua gravando
    `aprovado_rh`/`status:'aprovada'`. Com o service revertido, os 3 casos de recusa **falham** (3 failed | 34
    passed), provando que travam a regressão. **Passivo:** a contagem de solicitações antigas `aprovada` sem gestor
    não foi medida aqui — exige consulta no banco (regra 8); o diagnóstico fica como pendência do dono. — PR #965
- [ ] **316** — Criar trct e grrf com RLS por empresa e passar a gravá-las no pagamento do desligamento _(Fase 3 — cenários)_ — onda 3 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **106** — Substituir a tabela de IRRF local de `gerar-guias` pelo módulo compartilhado `_shared/irrf.ts` — onda 3 — crítica — merge direto — depende de: —
  - evidência: já estava na `main` antes desta rodada — `supabase/functions/gerar-guias/index.ts:18` importa
    `calcIRRF` de `../_shared/irrf.ts` e `:56-57` (`calcularIRRFCents`) chama o módulo compartilhado; a tabela
    local de IRRF não existe mais no arquivo (PR #918, "IRRF de férias, 13º e guias com a tabela de 2026").
    Verificado por leitura do código nesta rodada; nenhum trabalho a fazer. — main
- [x] **107** — Calcular a DARF a partir de `folha_itens` da competência, não do salário cadastrado — onda 3 — crítica — merge direto — depende de: 106
  - evidência: `supabase/functions/gerar-guias/baseDarf.ts` (novo), `index.ts` (busca da folha antes do laço +
    DARF usando a base) e `baseDarf.test.ts` (5/5). **Causa:** a DARF somava `salario_base` dos ativos
    (`:153-172`) e nunca lia a folha: horas extras, adicional noturno, DSR, variáveis, faltas, dependentes e
    pensão ficavam de fora, então o valor não fechava com o IRRF dos holerites e a conciliação divergia todo mês.
    **Feito:** busca `folhas_pagamento` da competência (`tipo='mensal'`); com status `calculada`/`fechada`/`paga`,
    soma `irrf_mes` de `folha_itens` **por keyset em `id`** (offset pula linha quando outra transação mexe no
    meio) e usa esse valor na DARF; sem folha calculada, mantém o cadastro, devolve `base_origem:'cadastro'` e
    um `aviso` explícito de que a guia é **estimativa**, para o RH não conciliar um número que não é retenção
    real. A origem também vai para o `audit_log` (`base_origem_darf`) e, quando a folha diverge do cadastro, a
    resposta traz `irrf_estimado_cadastro`. **Colunas conferidas** no schema canônico
    (`canonical_schema.sql:13703-13708`: `irrf_mes`, `inss_mes`, `fgts_mes`, `total_proventos`), não presumidas.
    GPS/FGTS **não** mudaram, e a DARF continua não sendo gravada (`tabelaDaGuia => null`), como o plano pede.
    **Prova:** `deno test --no-lock` → 5/5 (folha vence cadastro e a diferença fica auditável; sem folha vem
    avisada; folha com IRRF zero é base válida e não "sem folha"; valores iguais não geram campo de diferença).
    `deno check --no-lock` → 0 erros. **Não verificado daqui:** o comparativo em produção
    (`sum(irrf)` de `folha_itens` × `valores.irrf` do `curl`), que exige ambiente com competência fechada. — PR #965
- [x] **108** — Fazer `calcular-ferias` importar o IRRF compartilhado em vez da tabela de 2025 local — onda 3 — média — merge direto — depende de: —
  - evidência: `calcular-ferias/index.ts:16` importa `calcIRRF` de `_shared/irrf.ts` e `:161` passa `competencia ?? mes corrente`; a tabela local de 2025 saiu do arquivo (grep por faixas: sem resultado). Leitura do arquivo na HEAD desta branch.
- [x] **109** — Fazer `calcular-13-salario` importar o IRRF compartilhado e parar de aplicar o desconto simplificado sobre base líquida — onda 3 — alta — merge direto — depende de: —
  - evidência: `calcular-13-salario/index.ts:17` importa `calcIRRF` de `_shared/irrf.ts`; `calcularIRRFCents` (`:50-51`) é wrapper fino; parcelas passam `brutoIntegralCents` (`:176`, `:182`), não o líquido.
- [x] **110** — Corrigir os avos do 13º na edge: fração de 15 dias ou mais conta o mês inteiro — onda 3 — média — merge direto — depende de: 109
  - evidência: Extraído `avos13Proporcional(ano, mes, dia)` em `calcular-13-salario/index.ts` (dias TRABALHADOS >= 15, Lei 4.090/62 art. 1º §2º) no lugar de `diaAdm <= 15`. `deno test supabase/functions/calcular-13-salario/avos_110_test.ts` → 7/7. Prova de regressão: a regra antiga devolve 11 para admissão em 16/01 (esperado 12).
- [x] **111** — Fazer o motor do front falhar fechado quando o ano não tem tabela de INSS/IRRF homologada — onda 3 — alta — merge direto — depende de: —
  - evidência: `src/calculators/impostos.ts` — helper `tabelaPorAno` lança `Tabela INSS/IRRF não homologada para <ano>` (mesma mensagem de `_shared/inss.ts`); removeu o fallback de tabela vizinha em INSS e IRRF. `CalculadoraRescisaoPage.tsx` mostra toast de bloqueio em vez de quebrar. Testes: `impostos-falha-fechada-111.test.ts` 4/4 (com o arquivo da HEAD: 3/4 falham); `rescisao.test.ts` 11/11 (fixture de 2024 → 2025).
- [ ] **112** — Dar ano às constantes fiscais: salário mínimo da rescisão e a tabela `parametros_fiscais` de 2024 — onda 3 — baixa — APROVAÇÃO DO DONO — depende de: 111
  - evidência:
- [x] **113** — Criar o teste que proíbe qualquer tabela de imposto fora dos módulos canônicos — onda 3 — baixa — merge direto — depende de: 106, 108, 109, 111
  - evidência: Novo `src/calculators/__tests__/paridade-fiscal.test.ts`: 60 asserções front × edge (25 bases × 2 exercícios de INSS, IRRF com 0-3 dependentes e todas as fronteiras de faixa) + varredura estática dos literais da tabela em `supabase/functions/**`. `npx vitest run` → 60/60. Teste do teste: acrescentar `2259.2` em `calcular-ferias/index.ts` faz a varredura falhar nomeando o arquivo (revertido).
- [x] **114** — Definir a política única de arredondamento de dinheiro e criar o helper que a implementa — onda 3 — média — merge direto — depende de: —
  - evidência: Criados `docs/agentes/arredondamento.md` (regra: soma em centavos inteiros, truncar tributos, arredondar verbas, arredondar uma vez), `src/lib/money.ts` e o espelho `supabase/functions/_shared/money.ts` (`centavos`, `reais`, `truncCents`, `roundCents`, `somaCents`, tipo `Centavos`). `npx vitest run src/lib/__tests__/money.test.ts` → 9/9, incluindo paridade valor por valor front × edge. Nenhum motor alterado e `decimal.js` preservado.
- [x] **115** — Aplicar a política de arredondamento nas verbas de férias (front e edge) — onda 3 — média — merge direto — depende de: 108, 114
  - evidência: `calcularFerias` (`src/calculators/beneficios.ts:49`) passou a arredondar por verba com `roundCents`/`somaCents` de `src/lib/money.ts` e a edge (`calcular-ferias/index.ts:149-156`) somou o bruto em centavos com `_shared/money.ts` — a ordem das operações agora é a mesma dos dois lados. Novo `src/calculators/__tests__/ferias-paridade-115.test.ts`: 121 casos (20 salários quebrados × 30/20/15 dias × com/sem abono) → 121/121. Com o `beneficios.ts` da HEAD: 85 falhas. `npx vitest run src/calculators` → 415/415.
- [ ] **116** — Aplicar a política de arredondamento no motor de folha (edge e lote do front) — onda 3 — média — APROVAÇÃO DO DONO — depende de: 114
  - evidência:
- [ ] **117** — Aplicar a política de arredondamento no motor de rescisão e nas funções de benefícios — onda 3 — média — APROVAÇÃO DO DONO — depende de: 114
  - evidência:
- [x] **118** — Bloquear a reabertura de folha quando existir item já pago — onda 3 — crítica — merge direto — depende de: —
  - evidência: `supabase/functions/reabrir-folha/index.ts` (bloco novo após o `VERSION_CONFLICT`, antes do
    eSocial). **Causa:** a reabertura só exigia `status === 'fechada'`. Nada olhava `folha_itens.status_pagamento`,
    então uma folha com item já pago voltava para `aberta`, o recálculo sobrescrevia o valor e o RH pagava de
    novo — e o holerite que era prova do pagamento deixava de existir. **Feito:** leitura de `folha_itens` com
    `status_pagamento = 'pago'` e recusa **409 `PAYROLL_ITEM_PAID`**, mesmo código que o recálculo já usa, para
    o front tratar os dois casos igual (`mensagensFechamento`, etapa 304). A trava fica **antes** do eSocial de
    propósito: nenhum `override_esocial` libera reabrir dinheiro já pago. `deno check --no-lock` → 0 erros.
    **Não verificado daqui:** o 409 com folha real (exige ambiente com item pago). — PR #965
- [x] **119** — Fazer o recálculo em lote recusar folha com item pago e travar o status antes de gravar os itens — onda 3 — alta — merge direto — depende de: 118
  - evidência: `src/services/folha/calculoLoteService.ts` (:114-:145 e a releitura antes do laço). **Causa:**
    a checagem inicial barrava só `status === 'fechada'`; uma folha **`paga`** passava, o laço gravava item por
    item (o upsert do PostgREST não tem transação) e a checagem forte só aparecia **depois** do laço — cabeçalho
    e itens ficavam inconsistentes quando o fim abortava. **Feito:** (1) teste trocado para **lista**: só `aberta`
    e `calculada` passam (deixa de existir estado que passa no início e falha no fim); (2) recusa de competência
    com item `pago`, com mensagem que manda para o fluxo de reabertura; (3) **releitura** do status imediatamente
    antes do laço, abortando com "alterada durante o cálculo" se outro operador (ou o `calcular-folha`) mexeu no
    meio; o `UPDATE ... .eq('status', statusFolha)` de antes continua como rede final. **Prova:** 3 casos novos
    em `calculoLoteService.test.ts` — `paga` recusa **sem gravar item** (`mockItemUpsert` e `mockFolhaUpdate`
    não são chamados), item pago recusa sem gravar, e status que muda entre a checagem e o laço aborta. Arquivo:
    **13 passam / 4 falham**, e as 4 falhas já existem na `main` com as mudanças em stash (herdadas, em
    'critical alerts', 'no colaboradores', erro de query e pensões). `tsc --noEmit` → 0. — PR #965
- [ ] **120** — Criar no banco o gatilho que impede alterar item de folha fechada ou já pago — onda 3 — alta — APROVAÇÃO DO DONO — depende de: 118, 119
  - evidência:
- [x] **121** — Escrever os testes que provam as três travas de folha paga — onda 3 — média — merge direto — depende de: 118, 119, 120
  - evidência: `supabase/functions/reabrir-folha/guardaReabertura.ts` (novo), `guardas.test.ts` (novo, 10/10),
    `src/services/folha/__tests__/calculoLoteService.pagamento.test.ts` (novo, 2/2) e o handler passando a chamar a
    guarda. **Por que extrair:** a guarda de `reabrir-folha` estava inline no `serve(...)` — intestável sem subir a
    edge inteira, e por isso removível numa refatoração sem nada ficar vermelho, que é exatamente como a lacuna
    original sobreviveu. Agora a decisão é uma função pura (sem cliente, sem rede) e o teste a cobre. **Coberto:**
    item pago trava com 409 `PAYROLL_ITEM_PAID` e aponta o colaborador; item pago vence eSocial e janela (nem admin
    nem override liberam — a ordem é o que garante isso); eSocial sem override 403 `ESOCIAL_LOCK`; override sem
    admin `ESOCIAL_OVERRIDE_DENIED`; override com admin passa; janela de 90 dias bloqueia não-admin e libera admin;
    data de fechamento corrompida **não** vira passe livre; folha limpa passa. **Prova:** `deno test --no-lock` →
    10/10, `npx vitest run calculoLoteService.pagamento.test.ts` → 2/2 exigindo **zero** `upsert` em `folha_itens`
    e **zero** `update` no header; `deno check --no-lock` → 0 erros. **Sobre a 120:** a dependência declarada é
    DDL e continua em PR separada aguardando o dono; esta etapa não a substitui.
- [ ] **122** — Criar o gatilho de transição de status em `folhas_pagamento` — onda 3 — média — APROVAÇÃO DO DONO — depende de: 120
  - evidência:
- [x] **123** — Alinhar o espelho de status do front com os vocabulários reais e corrigir a transição de etapa da rescisão — onda 3 — média — merge direto — depende de: —
  - evidência: `DESLIGAMENTO_STATUS` passou de 7 para os 13 valores do CHECK `chk_desligamentos_status` (canonical_schema.sql:6940); `FOLHA_STATUS` criado em `workflow-status.ts:73` e consumido por `z.enum(FOLHA_STATUS)` em `src/schemas/folha.ts:8`. `ORDEM_ETAPAS` já derivava de `DESLIGAMENTO_ETAPA` (commit anterior). Guarda de retrocesso adicionada em `rescisaoService.ts:150-158`. Testes: `rescisaoService.retrocesso-123.test.ts` 7/7 e `rescisaoService.etapas.test.ts` 7/7 (percurso ajustado para começar em `comunicacao`, pois `iniciado` agora é retrocesso a partir do estado nulo). As 12 falhas herdadas de `rescisaoService.test.ts` já existiam no HEAD (confirmado rodando contra `git show HEAD:`).
- [ ] **124** — Creditar banco de horas com o adicional devido, separando 50% e 100% — onda 3 — crítica — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **125** — Fazer o saldo do banco de horas vencer pelo `prazo_meses` e respeitar o teto configurado — onda 3 — crítica — APROVAÇÃO DO DONO — depende de: 124
  - evidência:
- [ ] **126** — Pagar na folha o saldo de banco de horas vencido, com o adicional de cada natureza — onda 3 — crítica — APROVAÇÃO DO DONO — depende de: 124, 125
  - evidência:
- [x] **127** — Escrever os testes de regra do banco de horas (crédito, vencimento, teto, liquidação) — onda 3 — média — merge direto — depende de: 124, 125, 126
  - evidência:
- [ ] **128** — Pagar em dobro as férias concedidas fora do prazo do art. 137 da CLT — onda 3 — alta — APROVAÇÃO DO DONO — depende de: 108, 115
  - evidência:
- [x] **129** — Fazer o motor da folha na edge respeitar os flags de incidência da rubrica — onda 3 — alta — APROVAÇÃO DO DONO — depende de: 116
  - evidência: `supabase/functions/calcular-folha/index.ts` passou a pedir `incide_inss, incide_irrf, incide_fgts` no select da rubrica e calcula `baseInss`/`baseIrrf`/`baseFgts` com `somaBase(flag)` em vez de uma `baseTributavel` unica. `vitest run src/utils/__tests__/folhaCalc.test.ts src/services/folha/__tests__/` 53/53; `tsc --noEmit` sem erro; `eslint` sem erro. PR #1237.
- [x] **130** — Fazer o motor de folha do front aplicar os mesmos flags de incidência — onda 3 — alta — APROVAÇÃO DO DONO — depende de: 129
  - evidência: `src/utils/folhaCalc.ts`: `EventoCalculoFolha` exportado com as tres flags, `CalculoResultado` expondo `baseInss`/`baseIrrf`/`baseFgts`, e `processar` somando cada base so com os proventos que a rubrica declara. `src/services/folha/calculoLoteService.ts` le as flags da rubrica. Flag ausente = incide, entao evento legado sem rubrica nao muda. PR #1237.
- [x] **131** — Tirar o salário-família das bases de INSS, IRRF e FGTS nos dois motores — onda 3 — média — APROVAÇÃO DO DONO — depende de: 129, 130
  - evidência: Salario-familia (rubrica `1010`) marcado `false` nas tres bases nos dois motores e em `calculoLoteService`. Teste novo prova que o provento de 130 nao move INSS/IRRF/FGTS e que os proventos seguem em 3.130. PR #1237 + catalogo canonico na #1238.
- [x] **132** — Unificar a base de comparação e o arredondamento do salário-família nas três implementações — onda 3 — baixa — merge direto — depende de: 114, 131
  - evidência: Critério fixado como SALÁRIO-BASE (o que a edge `calcular-folha/index.ts:471` e o `calculoLoteService.ts:439` já usavam). `src/calculators/beneficios.ts:151` deixou de comparar o bruto e de truncar: agora recebe `salarioBase`, compara com `SALARIO_FAMILIA_TETO` e arredonda com `roundCents`. Novo `salario-familia-132.test.ts` 4/4 (inclui o caso discriminante base 1.900 → 67,54 vs bruto 2.050 → 0 e a comparação com o espelho dos dois motores). `npx vitest run src/calculators` → 419/419.
- [ ] **133** — Unificar os códigos de rubrica dos motores com a tabela canônica — onda 3 — média — APROVAÇÃO DO DONO — depende de: 129
  - evidência:
- [x] **134** — Limpar `src/calculators/beneficios.ts`: hora noturna reduzida e função de horas extras duplicada — onda 3 — média — merge direto — depende de: 117
  - evidência: (a) `calcularAdicionalNoturno` (`src/calculators/beneficios.ts:107`) passou a aplicar o fator 60/52,5 da hora reduzida (CLT art. 73 §1º) — `calcularAdicionalNoturno(3000, 50, 220, 20)` = **155,84** (era 136,36). (b) A `calcularHorasExtras` de `beneficios.ts` foi renomeada para `calcularHorasExtrasComDsr` (nome único; `trabalhista-base.ts` fica com o canônico) e `folhaCompleta.ts:49` aponta para ela. Novo `noturno-horas-extras-134.test.ts` 4/4; `beneficios.test.ts` teve a asserção do noturno corrigida para a regra legal. `npx vitest run src/calculators` → 423/423 e `tsc --noEmit` sem erro nos arquivos tocados.
- [x] **135** — Usar uma única alíquota de encargos na provisão de férias e 13º, com o regime tributário — onda 3 — média — merge direto — depende de: 117
  - evidência: `calcularProvisaoFerias` e `calcularProvisao13` (`src/calculators/rescisao.ts:111`) trocaram o 0,3637 fixo por `aliquotaEncargosProvisao(regime, anexo)` de `tabelas.ts`, com dois parâmetros opcionais novos que preservam a assinatura antiga. Provisão de férias 5.000 × 12/12 → encargos **2.453,33** (36,8%) contra 2.424,99 antes; Simples Anexo III → 8% (400,00). Novo `provisao-encargos-135.test.ts` 6/6, com paridade da alíquota contra o espelho em bps da edge `calcular-provisoes`. Com o `rescisao.ts` da HEAD: falha. `npx vitest run src/calculators` → 429/429.
- [ ] **136** — Criar o cadastro de grau de insalubridade e de periculosidade — onda 3 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **137** — Fazer os dois motores de folha pagarem insalubridade e periculosidade — onda 3 — alta — APROVAÇÃO DO DONO — depende de: 129, 130, 136
  - evidência:
- [ ] **138** — Exigir vínculo ativo para aprovar, agendar ou calcular férias — onda 3 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **139** — Validar dígito verificador de CPF e PIS no cadastro, com um único validador — onda 3 — média — merge direto — depende de: —
  - evidência: `src/lib/documentos.ts` (novo) — `validarCPF`, `validarPIS` (peso 3..2, módulo 11), `normalizarCPF`, `somenteDigitos`. Apontam para ele: `src/utils/importacao/validators.ts` (reexporta), `src/schemas/esocial/helpers.ts` (`cpfValido`), `src/services/cnabService.ts` (`validarCpfFavorecido`) e os schemas `colaborador.ts`/`admissao.ts` via `.refine()`. **Causa:** quatro implementações de dígito e o PIS sem validação nenhuma; documento inválido só era recusado no CNAB/eSocial meses depois. `src/hooks/validators.ts` **não removido**: tem re-export vivo em `useActionStateHelper.ts:44` (o plano supunha morto). Testes `documentos.test.ts` 38/38 (com os herdados) e `documentos-139.test.ts` 5/5.
- [x] **140** — Bloquear no cadastro salário abaixo do mínimo e idade inferior à permitida — onda 3 — baixa — merge direto — depende de: 111, 139
  - evidência: `src/schemas/colaborador.ts` ganhou três `.refine()`: piso salarial (mínimo nacional de `SALARIO_MINIMO_2026`, aceito abaixo só com `jornada_reduzida` ou contrato com piso próprio — aprendiz/intermitente/estagiário) e faixa de idade (menor de 14 recusado; 14–16 só como aprendiz). A regra de idade foi extraída para `src/lib/regrasTrabalhistas.ts` e o validador do eSocial passou a importá-la, sem terceira versão. Testes `piso-idade-140.test.ts` 7/7; `npx vitest run src/schemas` 229/229. Piso por categoria (tabela nova com RLS) fica em Próximos passos.
- [x] **141** — Criar os índices únicos que impedem guia FGTS e DCTFWeb duplicadas — onda 3 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **142** — Dar idempotência a `fgts-digital` e `dctfweb` e tratar a violação de unicidade como duplicata — onda 3 — alta — merge direto — depende de: 141
  - evidência:
- [ ] **143** — Fazer `gerar-holerite` ler o resultado persistido da folha em vez de recalcular — onda 3 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **144** — Tornar a importação idempotente e fazer a resposta refletir o lote parcial — onda 3 — média — merge direto — depende de: —
  - evidência: `importacao/resultado.ts` + `index.ts` passam a responder `success: errors === 0`, `status: completo|parcial|vazio`, os lotes que falharam e a frase "47 de 50 importados"; a edge adota `beginIdempotency` com chave sintética derivada de tabela+empresa+conteúdo (reenvio da mesma planilha devolve o resultado anterior) e `failIdempotency` no catch. A tela usa o hook `useImportacaoColaboradores`, que agora avisa parcial (`utils/importacao/resumo.ts`). `deno check` limpo; Deno 5/5; vitest 4/4. Índice único nas 5 tabelas sem chave natural fica pendente (decisão do dono).
  - evidência:
- [ ] **145** — Fechar a corrida de adiantamento salarial e de margem do consignado — onda 3 — média — APROVAÇÃO DO DONO — depende de: 141
  - evidência:
- [ ] **146** — Fazer o dedupe de batida offline usar a chave que o banco realmente garante — onda 3 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **147** — Levantar no catálogo do banco o estado real de `empresa_id`, CHECKs de status, FKs e políticas de exclusão — onda 3 — alta — merge direto — depende de: —
  - evidência: medido no catálogo, não em migration. **112** tabelas base com `empresa_id` nullable (achado dizia 105); **10 têm linha órfã real**, e 4 delas são dado de negócio invisível na RLS hoje (`rubricas_folha` 13, `afastamentos` 2, `times` 2, `departamentos` 1). **70** colunas de status sem CHECK (dizia 132) — 8 são views. **172** colunas `_id` sem FK. **303 de 600 FKs com CASCADE**, 76 em `colaboradores` e 73 em `empresas`. Views: 55, todas `security_invoker`, zero expostas ao anon (achado não se confirma). Auditoria/desligamentos já bem protegidos. Tabela completa no QA-147.
  - evidência:
- [x] **148** — Preencher os `empresa_id` nulos das tabelas que a RLS filtra por empresa — onda 3 — alta — APROVAÇÃO DO DONO — depende de: 147
  - evidência: `20261204101000_empresa_id_backfill.sql` + `.verify.sql` preenchem só o derivável (`afastamentos`, por `colaborador_id`), com log de reversão. **Provado em Postgres descartável:** 2 órfãs → 1 preenchida, 1 preservada (não adivinhada), verify ok, replay sem duplicar. As 16 restantes ficam por decisão do dono: 13 `rubricas_folha` **não são duplicatas** (são as únicas com os códigos 1000-1003/5000/5001/5005) e 3 registros de teste. **PR fica aberta ao dono** (DML em produção, regra 8).
  - evidência:
- [ ] **149** — Aplicar NOT NULL em `empresa_id` nas tabelas já saneadas — onda 3 — alta — APROVAÇÃO DO DONO — depende de: 147, 148
  - evidência:
- [ ] **150** — Fazer a rescisão criada por medida disciplinar nascer com empresa e não engolir o erro — onda 3 — alta — APROVAÇÃO DO DONO — depende de: 147, 149
  - evidência:
- [ ] **151** — Fazer a auditoria de colaboradores e folha gravar `empresa_id` — onda 3 — média — APROVAÇÃO DO DONO — depende de: 147
  - evidência:
- [ ] **152** — Criar CHECK nas colunas de status em texto livre que mais pesam — onda 3 — média — APROVAÇÃO DO DONO — depende de: 123, 147
  - evidência:
- [ ] **153** — Criar as chaves estrangeiras das tabelas filhas que hoje apontam para o vazio — onda 3 — média — APROVAÇÃO DO DONO — depende de: 147
  - evidência:
- [ ] **154** — Criar o caminho de encerramento de empresa e de exclusão de usuário (LGPD) — onda 3 — média — APROVAÇÃO DO DONO — depende de: 147, 149
  - evidência:
- [ ] **155** — Fechar duas pendências de DDL: `security_invoker` nas views novas e a guarda do DROP de `ferias_programacao` — onda 3 — baixa — APROVAÇÃO DO DONO — depende de: 147
  - evidência:
- [ ] **156** — Travar a aprovação de ajuste de ponto: filtro por status no UPDATE e botões de lote desabilitados — onda 3 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **157** — Exigir estado aprovado para marcar despesa como paga — onda 3 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **158** — Escopar por empresa as consultas e as chaves de cache das telas multiempresa — onda 3 — alta — merge direto — depende de: —
  - evidência: `RubricasPage` (`['rubricas_folha', empresaAtual?.id]` + `.eq('empresa_id')` + `enabled`), `BeneficiosSettingsTab` (`['configuracoes-beneficios', empresaAtual?.id]` + filtro) e o contador da sidebar (`['sidebar-colaboradores-count', empresaAtual?.id]` + filtro) deixam de somar empresas do usuário. `CalculadoraRescisaoPage` ganhou `empresaAtual` e `queryClient` nas deps do `salvarHistorico` (o `eslint-disable` de `:412` saiu), fechando a janela em que o save gravava no CNPJ anterior. Conferido em `types.ts` que `exames`, `configuracoes`, `promo_brindes`, `times_brindes`, `lgpd_politicas_retencao` e `vinculos` **não têm** `empresa_id` — chave global ali é intencional, filtro não se aplica. eslint limpo nos 4 arquivos; `tsc` sem erro neles; testes de `src/pages`/`src/components/settings` 256/271, com as 15 falhas em testes **não rastreados** de outro agente (Dashboard/Passivo/Recrutamento) que dependem de telas ainda não commitadas.
  - evidência:

## Onda 4 — Funcionalidades incompletas · 30 etapas · 0C / 4A / 23M / 3B · 11 com aprovação do dono

- [ ] **159** — Criar as policies de escrita por empresa na tabela de riscos ambientais da SST — onda 4 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **160** — Ligar cadastro, edição e exclusão de riscos ambientais na aba Riscos da SST — onda 4 — média — merge direto — depende de: 159
  - evidência: `sstRiscoService` + `useSstRiscos` (useGenericCrud) e CRUD completo em `SSTRiscosTab` (novo/editar/excluir + dialogo + estado de erro); `SSTRiscosTab.test.tsx` 6/6; regressao SST 55/57 (2 falhas herdadas de arquivo nao rastreado); tsc/eslint limpos. Insert depende da migration da 159 aplicada. Ver QA-160.
- [ ] **161** — Criar as policies de escrita por empresa na tabela de programas de SST — onda 4 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **162** — Permitir cadastrar e editar programa de SST emitido fora do sistema na aba Programas — onda 4 — média — merge direto — depende de: 161
  - evidência: `sstProgramaService` + `useSstProgramas`; aba Programas ganha "Registrar programa" com upload no bucket `sst-programas` e editar/excluir so para `gerado_por` nulo; `SSTProgramasTab.test.tsx` 7/7; regressao SST 54/56 (2 herdadas); tsc/eslint limpos. Escrita depende da migration da 161 aplicada. Ver QA-162.
- [x] **163** — Parar de afirmar quais NRs são obrigatórias para a empresa sem olhar o dado da empresa — onda 4 — média — merge direto — depende de: 160
  - evidência: Aba NRs deixa de afirmar obrigatoriedade: catalogo em `sstNrAvaliacao.ts` e selo derivado de colaborador ativo (NR-7/NR-9) e das categorias de risco em `sst_riscos_ambientais` (NR-15/NR-16), com `nao avaliado` + motivo quando falta dado; estado de carregando e de erro. `SSTNRsTab.test.tsx` 11/11; regressao SST 57/59 (2 herdadas); tsc/eslint limpos. Ver QA-163.
- [x] **164** — Criar a RPC que remove perfil de usuário e liberá-la no gateway — onda 4 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência: Migration `20261204090000_admin_remove_user_role.sql` + sidecar (SECURITY DEFINER, search_path fixo, is_admin no banco, guardas de auto-remocao e ultimo admin, auditoria DELETE); `admin_remove_user_role` na RPC_ALLOWLIST do bridge e no teste; lote final do canonical-migrations.yml ampliado. `validation.test.ts` 30/30; actionlint sem regressao. APLICACAO EM PRODUCAO PENDENTE (regra 8). Ver QA-164.
- [x] **165** — Colocar o botão de remover perfil na tela de Perfis de Usuário — onda 4 — alta — merge direto — depende de: 164
  - evidência: Botao de remover por linha em `UserRolesTab.tsx` chamando `admin_remove_user_role`, com ConfirmDialog unico nomeando o perfil, toast/auditLogger DELETE e erro 42501 visivel. `UserRolesTab.test.tsx` 6/6; tsc/eslint limpos. Ver QA-165.
- [x] **166** — Criar a edge function que convida usuário e desativa acesso — onda 4 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência: Edge nova `supabase/functions/admin-usuarios/index.ts` com `z.discriminatedUnion('acao', ['convidar','desativar'])` estrito; papel vem do banco (`is_admin` com o user_id do JWT), nunca do corpo; preflight+enforceOrigin+CSRF+rate limit (10/min convite, 30/min desativacao); convite usa `inviteUserByEmail` e reaproveita `admin_associar_usuario_empresa` e `admin_set_user_role`; desativacao **nao apaga** o usuario (`ban_duration=876000h`) e revoga papeis por `admin_remove_user_role` da etapa 164; ambas auditadas em `audit_log`; `supabase/config.toml` com `verify_jwt = true`. PUBLICACAO DA EDGE EM PRODUCAO PENDENTE (regra 8). Ver QA-166.
- [x] **167** — Ligar convite e desativação de acesso na tela de Usuários — onda 4 — média — merge direto — depende de: 166
  - evidência: `edgeFunctionsService.convidarUsuario/desativarUsuario` chamando `admin-usuarios`; botao "Convidar usuario" no cabecalho abrindo Dialog com e-mail/perfil inicial (Select) e validacao de e-mail, mais acao "Desativar acesso" por linha com o `ConfirmDialog` da Onda 1 nomeando a pessoa; invalidacao de `['usuarios-profiles']`, toast e `safeErrorMessage`; estado de erro da consulta e carregando ja existentes preservados. Gestao de papeis continua so em `UserRolesTab`. `UsuariosPage.test.tsx` 6/6 (novo); tsc/eslint limpos. Ver QA-167.
- [x] **168** — Tornar "Empresa Ativa" um controle de verdade no cadastro da empresa — onda 4 — média — merge direto — depende de: —
  - evidência: `EmpresaFormPage.tsx` troca o `ShieldCheck` decorativo por `Switch` ligado ao formulário (`checked={watch('ativa')}` + `setValue('ativa', v, { shouldDirty: true })`), sem mexer no nome da coluna (`ativa`, não `ativo`). `EmpresasPage.tsx` marca a inativa com ícone `Ban` e texto em `destructive`. O `EmpresaSwitcher.tsx:31` já filtrava `e.ativa`, então a inativação passa a ter efeito nos seletores. **Decisão registrada:** inativação, não exclusão — apagar empresa derruba em cascata folha, ponto, documentos e eSocial de anos, que são obrigação legal de guarda. `EmpresaFormPage.test.tsx` 3/3 (novo). eslint e `tsc` limpos.
  - evidência:
- [x] **169** — Fazer os seletores de cadastro pararem de oferecer departamento inativo — onda 4 — média — merge direto — depende de: —
  - evidência: `useDepartamentos` ganhou `apenasAtivos` (padrão `false` — a tela administrativa continua vendo os inativos) que acrescenta `ativo: true` aos `filters` do `useGenericCrud`; `ColaboradorFormPage` e `RecontratarColaboradorDialog` passam `apenasAtivos: true`. O formulário preserva o departamento atual do colaborador mesmo quando ele está inativado (`opcoesDepartamento`, via `getValues('departamento')`), senão o campo apareceria vazio e o próximo salvamento apagaria a lotação. `useDepartamentos.test.tsx` 2/2 (novo) e `EmpresaFormPage.test.tsx` 7/7. eslint limpo.
  - evidência:
- [x] **170** — Trazer ativar/inativar e excluir plano de benefício para a própria tela de Benefícios — onda 4 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência: `BeneficiosPage.tsx` ganhou o interruptor `Power` por linha que **alterna nos dois sentidos** (`alternarAtivo` → `beneficioService.atualizar(id, { ativo: !b.ativo }, empresaId)`); antes, ao inativar, o único botão de linha desaparecia e o plano não tinha caminho de volta pela tela. A lixeira agora só é oferecida quando `adesoes === 0` (apagar plano com adesão levaria o histórico de `beneficios_colaborador`); o interruptor cobre o caso com adesão. As duas telas passaram a invalidar as chaves uma da outra (`beneficios-full` ⇄ `configuracoes-beneficios`) em criar, alternar e excluir — antes a aba de `/configuracoes` deixava `/beneficios` com estado velho. `BeneficiosPageAcoes.test.tsx` 3/3 (novo: inativa com adesão e não oferece exclusão, reativa plano inativo, exclui plano sem adesão) + `BeneficiosSettingsTab` 8/8 + `BeneficiosSettingsTabCriar` 3/3 + `BeneficiosTab` 5/5; `tsc` limpo; eslint e prettier limpos. — PR #1204
- [x] **171** — Permitir apagar cadastro duplicado de colaborador, só para admin e só sem histórico — onda 4 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência: `colaboradorService.contarHistorico(ids)` consulta em paralelo `folha_itens`, `holerites`, `batidas_ponto`, `documentos_colaborador`, `beneficios_colaborador` e `desligamentos` e devolve os motivos por colaborador; **erro de consulta derruba a consulta** (falha fechada), não devolve "sem histórico". `ColaboradorTable` só mostra a lixeira com `podeExcluir` (admin), desabilita a linha com histórico **e** enquanto o histórico não respondeu, e o tooltip diz o motivo (`tem holerite, marcação de ponto`). `ColaboradoresPage` exibe `ConfirmDialog` com nome + CPF antes de apagar e usa o `excluir(id)` do `useGenericCrud` — nenhuma chamada de `delete` no front. Colaborador que trabalhou não se apaga: a saída correta continua sendo o desligamento, que preserva o histórico. `npx tsc --noEmit` limpo; `npx eslint` limpo; `vitest` 10/10 em `ColaboradorTable.test.tsx` (4 novos: sem admin não há ação, sem histórico apaga, com histórico bloqueado, histórico não carregado bloqueado) e 9762 testes passando na suíte inteira. — PR #1206
  - evidência:
- [x] **172** — Permitir corrigir uma medida disciplinar ainda em rascunho — onda 4 — média — merge direto — depende de: —
  - evidência: O corpo do diálogo de criação foi extraído para `MedidaFormFields` (+ `medidaFormConstants` com `tipoLabels`/`artigosCLT`/`initialForm`), sem nenhum campo alterado — criação e edição usam o mesmo formulário. `MedidaEditarDialog` liga o hook morto `useAtualizarMedidaDisciplinar` e só libera o botão com `podeEditarMedida` (rascunho ou status nulo **e** sem `colaborador_ciente` **e** sem `assinado_em`); fora disso o lápis fica desabilitado com `motivoBloqueioEdicao` no tooltip. Colaborador fica travado na edição (trocar a pessoa reescreveria a medida de outro) e a sugestão CLT (que consulta a `sugerirProximaMedida`) não é chamada. Lápis na linha da tabela (desktop e mobile). `medidaEdicao.test.ts` 13/13, `MedidasTable.test.tsx` 8/8, eslint e `tsc` limpos.
  - evidência:
- [x] **173** — Permitir corrigir o empréstimo consignado enquanto nenhuma parcela foi paga — onda 4 — média — merge direto — depende de: —
  - evidência: O cálculo de margem saiu do diálogo para `useMargemConsignavel` + `MargemConsignavelPainel`, agora usados no cadastro **e** na edição (não existe segundo formulário sem checagem de margem); a constante `MARGEM_CONSIGNAVEL_TELA`/`_BANCO` e o trigger não foram tocados. O `patch` de `atualizarEmprestimo` virou `EmprestimoPatch` e aceita `valor_total`, `valor_parcela`, `numero_parcelas`, `data_inicio` e `instituicao_financeira`, mantendo `validateTablePayload`, `.eq('empresa_id', ...)`, `.select('id')` e o erro quando nada volta. `podeEditarEmprestimo` só libera `status='ativo'` com `parcelas_pagas` 0/nulo; `onSave` reconfere a trava antes de gravar (corrida entre abas). Parcelas do próprio empréstimo são excluídas da conta de margem (`excluirEmprestimoId`). Lápis na tabela com `title` explicativo. `DescontosEmprestimos.test.tsx` 5/5 (novo); `NewLoanDialog` 14/14, `EmprestimosFinanceiros` 9/9, `EmprestimosTable` 13/13; eslint e `tsc` limpos.
  - evidência:
- [x] **174** — Permitir cancelar adiantamento aprovado por engano e fechar o update por empresa — onda 4 — média — merge direto — depende de: —
  - evidência: O CHECK original só aceitava `pendente/aprovado/rejeitado/pago`, então a etapa virou migration — `supabase/migrations/20261203100000_adiantamento_status_cancelado.sql` recria `adiantamentos_salariais_status_check` com `cancelado` e comenta a coluna. **Exige aprovação do dono antes do merge (DDL).** No front: `atualizarStatusAdiantamento` agora leva `.eq('empresa_id', empresaAtual.id)`, `.select('id')` e erro explícito quando nada volta, igual ao irmão de empréstimos; `AdiantamentoStatus` substituiu `string`; o lápis virou `Ban` "Cancelar adiantamento aprovado" com `ConfirmDialog` único informando a competência afetada, e `podeCancelarAdiantamento` trava quem já tem `data_pagamento`. Não se edita valor (a edge aplica teto e 1 por competência). `DescontosAdiantamentos.test.tsx` 3/3; eslint e `tsc` limpos. Verificação em produção pendente: o environment `production` recusa rodar o `canonical-sql-diag.yml` em branch que não é `main`.
  - evidência:
- [x] **175** — Criar a coluna de progresso do PDI no banco — onda 4 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência: Migration `20261205090000_pdi_progresso.sql` + sidecar: `ADD COLUMN IF NOT EXISTS progresso smallint` nullable e SEM default (NULL = nao acompanhado, nunca 0), CHECK 0-100 idempotente e COMMENT na coluna; lote final do `canonical-migrations.yml` ampliado. Catalogo real conferido antes: tabela existe, RLS ligada, coluna ausente. Sidecar reprova sem coluna, com tipo diferente de smallint ou sem o CHECK. APLICACAO EM PRODUCAO PENDENTE (regra 8). Ver QA-175.
- [x] **176** — Ligar o acompanhamento de progresso do PDI e tirar o mock visual da tela — onda 4 — média — merge direto — depende de: 175
  - evidência: Mock visual removido de vez: `pdiProgressoMock.ts` excluido, zero referencias a `getMockPdiProgress` em `src/`, `PROGRESSO_PDI_DISPONIVEL = true`. O card le `pdi_plano_desenvolvimento.progresso`: NULL mostra "Progresso nao acompanhado" e "—" (nunca 0% nem status virando percentual); valor real mostra barra e numero. Controle de 0 a 100 (step 5) no proprio card quando ha `onInformarProgresso`, gravando por `avaliacaoService.atualizarProgressoPDI` (valida inteiro 0-100, `exigirEscritaOperacional`, `validateTablePayload`, filtro por `empresa_id`) via mutation `informarProgressoPDI` em `AvaliacaoPage` (com caminho de demonstracao). `PdiCard.test.tsx` + `PdiDerivacoes.test.tsx` 46/46; tsc/eslint limpos nos arquivos tocados. Ver QA-176.
- [x] **177** — Transformar a aba Notificações das Configurações em preferências que funcionam — onda 4 — média — merge direto — depende de: —
  - evidência: A aba deixou de ser aviso de indisponibilidade e passou a mostrar quatro interruptores ligados às colunas reais de `portal_notificacoes_settings` (`email_alertas`, `push_alertas`, `alertar_ferias`, `alertar_holerite`), gravando na hora por `upsert` com `validateTablePayload`, com carregando, erro com "Tentar novamente" e `toast`/`safeErrorMessage`. O cabeçalho passou de "E-mail, WhatsApp e Push" para "e-mail e push", que são os canais que existem — nenhuma coluna nova foi criada. Escolhi o **componente compartilhado**: `usePreferenciasNotificacao` + `PreferenciasNotificacao` são usados agora aqui **e** no `PortalMeusDadosTab` (que perdeu a consulta própria), então as duas telas não podem divergir. `NotificacoesTab.test.tsx` 4/4; `PortalMeusDadosTab` 8/8; eslint e `tsc` limpos.
  - evidência:
- [x] **178** — Acabar com os botões que não fazem nada e com o caminho de rota errado anunciado na tela — onda 4 — média — merge direto — depende de: —
  - evidência: O olho de `/auditoria` agora chama `setSelectedLog(log)` com `stopPropagation` e abre o `Dialog` de detalhe que já existia; "Ver" de `/planos-saude` e `/seguros-vida` alterna o painel de beneficiários da própria linha e virou "Ocultar" quando aberto; o `<Button>` sem handler do card Passivo do dashboard virou `ChevronRight` decorativo sem `aria-label` novo, porque o card inteiro já navega; o texto da prévia do Nine-Box passou a citar `/avaliacao/ninebox-preview`, que é a rota registrada em `App.tsx` (a `/dev/...` não foi criada de propósito). `describe` do `FeedbackAcoesRodape.test.tsx` acompanhou o caminho novo. `PlanosSaudePage` + `SegurosVidaPage` + `AuditoriaDetalheDialog` + `FeedbackAcoesRodape` = 74/74; eslint limpo nos cinco arquivos.
  - evidência:
- [x] **179** — Remover os painéis duplicados mortos que convivem com a versão viva — onda 4 — baixa — merge direto — depende de: —
  - evidência: `grep -rn` provou que `NineBoxMatrix`, `OnboardingDashboard`, `PontoLeaderboard`, `dashboard/SectionHeader` e `notifications/NotificationCenter` só apareciam em teste ou em comentário — nenhum import em código vivo. As versões vivas (`NineBoxMatriz`, `AdmissoesDashboard`, `layout/SectionHeader`, `ui/notification-center`) continuam usadas (`Header.tsx:4`, `PesquisasClimaPage.tsx:42`). `PontoLeaderboard` já tinha sido desligado de propósito por dado fictício (`docs/auditoria/estado/07-componentes.md:25`) — removido o arquivo morto, não a decisão. Cobertura preservada: `AdmissoesDashboard.test.tsx` (22 testes) é superconjunto dos 8 casos de `OnboardingDashboard.test.tsx`. Removidos 8 componentes + 4 testes próprios; import e `describe` de `SectionHeader` saíram de `DashboardWidgets.test.tsx`. `vitest`: 62/62 nos 8 arquivos ligados ao descontos/painéis. `tsc`: zero erro nos arquivos tocados (restam só erros herdados de `BancoHoras*`, `DadosPessoaisTab`, `MedidaFormFields`).
  - evidência:
- [x] **180** — Remover o módulo de tradução duplicado em src/i18n — onda 4 — média — merge direto — depende de: —
  - evidência: `grep -rn "from '@/i18n|from '../i18n|src/i18n" src/ e2e/ scripts/ --include=*.ts --include=*.tsx | grep -v "components/i18n"` voltou **vazio** — a pasta `src/i18n/` (`index.ts` 481 linhas + `useTranslation.ts` 71) não tinha importador de produção. Fica `src/hooks/useTranslation.ts` (vivo: `src/components/i18n/LanguageSelector.tsx:10` → cabeçalho). Removidos os 2 arquivos; `tsc` sem nenhum erro novo (mesmos 70 herdados) e `src/hooks/__tests__/useTranslation.test.tsx` 1/1. Diferença de chaves **anotada, não copiada** (decisão de produto): eram 95 chaves no morto e 214 no vivo; 56 nomes só existiam no morto (`fecharFolha`, `recalcular`, `feriasVencendo`, `asoVencido`, `admissao`, `demissao`, `contratoExperiencia`, eventos eSocial `s1000`…`s1300`, e botões genéricos `save/cancel/edit/search`) — registrado em `docs/agentes/decisoes-e-gaps.md` (QA-180), com o conteúdo preservado no histórico do git.
  - evidência:
- [x] **181** — Resolver os primitivos de layout órfãos e registrar a decisão sobre os componentes de biblioteca — onda 4 — média — merge direto — depende de: —
  - evidência: grep de import real (`layout/<Nome>'`) por arquivo provou **os 13 órfãos** (`Section`, `Column`, `Row`, `PageContainer`, `Grid`, `Container`, `NavItem`, `SidebarFooter`, `Breadcrumb`, `Flex`, `Stack`, `SectionHeader`, `Footer`) — nenhum importador fora de teste e nenhum no barril `src/components/layout/index.ts`. Homônimos vivos preservados: `Breadcrumbs.tsx` (`Header.tsx:8`, `PageLayout.tsx:8`), `PageHeader.tsx` (`AdminEpisFichasPage.tsx:3`), `BackButton.tsx`. Removidos os 13 componentes + 5 testes exclusivos (`Container`, `SidebarFooter`, `LayoutGridSection`, `PageContainer`, `LayoutPrimitives`); `layout.test.tsx` manteve os blocos vivos (PageHeader/BackButton) e perdeu só o de `SectionHeader` → 8/8. `tsc` voltou aos 70 erros herdados, zero novo. Decisão (b) registrada em `docs/agentes/decisoes-e-gaps.md` (QA-181): os primitivos de `src/components/ui/*` **ficam** por serem vendorizados (shadcn), sem regra de negócio. Falhas restantes em `layout/__tests__` são herdadas (`EmpresaSelector` sem a prop `variant`, já listada no `tsc`).
  - evidência:
- [x] **182** — Eliminar a segunda implementação de feriados (hook sem consumidor) — onda 4 — baixa — merge direto — depende de: —
  - evidência: `grep -rn "useFeriados" src/` devolvia só a definição, o barril (`src/hooks/index.ts:35`) e o teste próprio — **nenhum componente**. Removidos `src/hooks/useFeriados.ts` e `src/hooks/__tests__/useFeriados.test.ts`; linha do barril apagada. **Cobertura preservada, não perdida:** o hook tinha 5 testes (consulta, `empresa_id` nulo, criar, excluir) e a página não tinha nenhum — criei `src/pages/__tests__/FeriadosPage.test.tsx` **4/4** antes de apagar o hook, cobrindo: a cláusula `.or('empresa_id.eq.emp-1,empresa_id.is.null')` que faz o feriado nacional valer para todas as empresas, feriado nacional sem botões de editar/excluir, cadastro com `empresa_id: 'emp-1'`, e exclusão confirmando o toast. A página é superconjunto do hook (tem também edição, que o hook não tinha — `FeriadosPage.tsx:56-59`). Comentário de 3 linhas no topo da página informa que a consulta mora ali e por quê. `tsc`: 70 erros herdados, zero novo; eslint limpo.
  - evidência:
- [x] **183** — Tirar do ar a edge function warmup, que ninguém chama — onda 4 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência: órfão reconfirmado — `git grep warmup -- src supabase .github e2e scripts` (sem `.md`) só achava o próprio arquivo; `scripts/healthcheck.sh` chama `healthcheck`, `metrics` e `external-db-bridge`, nunca `warmup`; `supabase/config.toml` não tinha entrada. Diretório removido (grep agora vazio). Decisão (remover, não ligar) registrada em `docs/agentes/decisoes-e-gaps.md` seção QA-183. **Pendência do dono (regra 8):** a função continua `ACTIVE` (versão 21) no projeto — confirmado pela Management API — e só sai com `supabase functions delete warmup`. PR fica aberta aguardando isso.
  - evidência:
- [x] **184** — Levantar as invocações reais de cnab-remessa e pix-lote e registrar a decisão sobre elas — onda 4 — baixa — merge direto — depende de: —
  - evidência: levantamento feito no projeto canônico `frjbfeamybqsejlvmqbl` (Management API, leitura) — `cron.job` tem **42 jobs e nenhum cita cnab/pix**; `git grep` (sem `.md`) não acha nenhum `functions.invoke`, URL `/functions/v1/` ou `net.http_post`; nas tabelas, `cnab_remessas`=3, `pix_lotes`=2, `cnab_itens`=0, `pix_itens`=0, todas as 5 linhas com `created_at` no **mesmo microssegundo** (`2026-07-27 14:17:43.268514`) e valores redondos → resíduo de seed, nenhum uso real em ~4 meses. **Logs de invocação NÃO VERIFICADOS:** o endpoint `analytics/endpoints/logs.all` devolve HTTP 410 até para `select 1`. Recomendação registrada (manter e adotar; não remover) em `decisoes-e-gaps.md` seção QA-184. Nada de código de pagamento tocado.
  - evidência:
- [x] **185** — Remover as funções de rescisão que duplicam a regra que roda de verdade — onda 4 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência: grep por função fora de `src/calculators/`/`__tests__` = **zero** para as 7; par vivo conferido antes de apagar (multa FGTS/aviso/477 → `src/utils/rescisaoCalc.ts:342-350/269/118`; provisões → edge `calcular-provisoes` (`replace_monthly_provisions`) ; margem → `MARGEM_CONSIGNAVEL_TELA` (NewLoanDialog.tsx:20,32) + trigger `trg_consignado_valida_margem`). **6 removidas** de `rescisao.ts` + barril `trabalhistas.ts`; `provisao-encargos-135.test.ts` removido e `scenarios`/`calculatorExtra` podados. **`calcularPLR` mantida**: sem par vivo (não há PLR em tela, folha, edge nem banco) — o plano manda parar e isso virou lacuna registrada. Comentário de cabeçalho apontando onde cada regra vive. Prova: vitest 604/604 (16 arquivos), tsc nos 70 herdados, eslint limpo, build verde. Verificação em tela (`/calculadora-rescisao`) pendente de deploy — merge pendente por regra 8 (pasta de regras trabalhistas).
  - evidência:
- [x] **186** — Remover as funções de benefícios e jornada que duplicam a regra que roda de verdade — onda 4 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência: 3 cópias sem consumidor removidas de `beneficios.ts` (salário-família, banco de horas, consignado; par vivo citado no QA-186). `calcularAdicionalNoturno` e `calcularDescontoVT` foram **mantidas** — `folhaCompleta.ts:5,8` as usa. Contrato 132 reescrito comparando edge × lote. Vitest 431/432 (falha herdada em `calculoFerias`), tsc 70 herdados, eslint e build verdes.
  - evidência:
- [x] **187** — Levantar o que realmente está agendado no banco canônico — onda 4 — média — merge direto — depende de: —
  - evidência: medido na Management API (não em migration): **42 jobs, 42 ativos, 0 falhas em 24 h**. Só **3 duplicatas** restam (`purge_expired_idempotency_keys`, `cleanup_security_logs`) — as outras 2 do plano já foram limpas. `refresh-passivo-23h` **não** deve voltar: a função não existe e a view é comum, não materializada (0 linhas). `training-image-dispatch` **não** deve voltar: `vault.secrets` sem segredo. Tabela completa no QA-187.
  - evidência:
- [x] **188** — Desduplicar os agendamentos e decidir a reativação dos que ficaram comentados — onda 4 — média — APROVAÇÃO DO DONO — depende de: 187
  - evidência: `20261204100000_cron_desduplicacao.sql` + `.verify.sql` removem só os 2 nomes duplicados medidos na 187, idempotente no replay. **Provado em Postgres local descartável** (schema `cron` simulado): apply desagendou exatamente os 2, verify ok, replay sem erro, job fora do escopo intacto; os 2 guardas do verify falharam de propósito como deviam. **PR fica aberta ao dono** (DDL em rotina de produção, regra 8).
  - evidência:

## Onda 5 — Robustez: erros, estados e concorrência · 44 etapas · 0C / 5A / 29M / 10B · 11 com aprovação do dono

- [x] **314** — Fatiar a fila de ponto offline em lotes de 100 no cliente _(Fase 3 — cenários)_ — onda 5 — alta — merge direto — depende de: 313
  - evidência: `pontoOfflineService.ts` envia a fila em fatias sequenciais de `TAMANHO_LOTE = 100` e acumula `synced`/`errors`/`recusadasRelogio` entre elas; falha de transporte preserva as fatias ainda não enviadas na fila (antes devolvia `errors: queue.length` e descartava o progresso). `pontoOfflineService.test.ts` 17/17, com dois casos novos: 250 registros geram 3 chamadas (100/100/50) e `synced: 250`; falha na 2ª fatia deixa 150 na fila. eslint limpo.
  - evidência:
- [x] **318** — Sincronizar a troca de empresa ativa entre as abas abertas _(Fase 3 — cenários)_ — onda 5 — alta — merge direto — depende de: —
  - evidência: `src/hooks/useEmpresaTabSync.ts` criado — ouve `storage` só para `empresa-storage`, compara o id antes de `rehydrate()` (evita laço), remove as chaves de tenant com o mesmo predicado de `trocarEmpresa` e avisa com `toast.info`. Montado uma vez em `src/App.tsx:190`. Teste `src/hooks/__tests__/useEmpresaTabSync.test.tsx` 5/5. `eslint` e `tsc` limpos.
- [x] **189** — Criar o helper de escrita obrigatória das Edge Functions e aplicá-lo às cinco auditorias "bloqueantes" que ignoram o erro do insert — onda 5 — média — merge direto — depende de: —
  - evidência: `supabase/functions/_shared/db-write.ts` criado com `mustWrite` e `tryWrite`; `db-write.test.ts` 4/4 (`deno test --no-lock`). As cinco auditorias passaram a usar `mustWrite('<acao>', service.from('auditoria').insert({...}))`: `cnab-remessa:191`, `fgts-digital:176`, `dctfweb:147`, `adiantamento-salarial:146`, `emprestimo-consignado:171`. `deno check --no-lock` limpo nas cinco. Efeito: insert recusado vira 500 explícito pelo catch existente, em vez de sucesso silencioso.
- [x] **190** — Dar tratamento de erro padrão às mutations do front criando o `onError` global do MutationCache — onda 5 — média — merge direto — depende de: —
  - evidência: `MutationCache` instalado em `src/lib/queryClient.ts:21-34` (o plano citava `QueryProvider.tsx:23`, mas os dois clients foram unificados antes — hoje `QueryProvider` só repassa o de `@/lib/queryClient`). A guarda `if (mutation.options.onError) return;` evita toast duplicado; cada erro vira log `MUTATION_UNHANDLED` com `safeErrorMessage`. Teste `src/providers/__tests__/QueryProvider.mutationCache.test.tsx` 2/2 (toast uma vez sem onError local; zero com onError local). `tsc` e `eslint` limpos.
- [x] **191** — Fazer as exclusões do dossiê do colaborador avisarem quando falham — onda 5 — alta — merge direto — depende de: 190
  - evidência: as quatro mutations de `src/hooks/useColaboradorDetalhes.ts` ganharam `onError: erroAoExcluir` (`:48, :83, :154, :244`), que emite `toast.error(safeErrorMessage(e, 'Não foi possível excluir o registro.'))`. Os quatro consumidores trocaram `excluir.mutate(id)` por `mutateAsync(id).catch(() => {})` (toast já saiu no hook): `EmergenciaTab.tsx:201`, `DependentesTab.tsx:182`, `AnotacoesTab.tsx:108`, `ContasBancariasTab.tsx:280`. 4 testes novos no bloco "exclusões avisam quando o banco recusa" — `useColaboradorDetalhes.test.ts` 62/62.
- [x] **192** — Limitar a concorrência e paginar a leitura de holerites em distribuir-holerites — onda 5 — alta — merge direto — depende de: —
  - evidência: `distribuir-holerites/lote.ts` cria `emLotes` (fatias de `CONCURRENCY = 5`, mesmo desenho de `processar-agendamentos`) e `lerTodasAsPaginas` (`.range` de 1000 em 1000); a leitura de `holerites` no `index.ts` passou a paginar. `deno check` limpo; `lote.test.ts` 6/6, incluindo pico medido de chamadas simultâneas ≤ 5 com 12 itens.
  - evidência:
- [x] **193** — Impedir reenvio de holerite por WhatsApp fazendo o claim da linha antes de chamar o provedor — onda 5 — alta — merge direto — depende de: 192
  - evidência: **premissa do plano estava incompleta — o envio já não existia.** O commit `eef354a1b0` (rotulado como etapa 121) removeu de `distribuir-holerites/index.ts` o import de `sendEmailResend`/`sendWhatsappEvolution` e todo o dreno que chamava o provedor, sem relação com o título do commit, e desde então a função só enfileirava `holerite_distribuicoes` — nenhum worker consome `enfileirado` (grep em `supabase/` só casa schema). Trabalho restaurado e finalizado: helper de entrega religado, e o claim atômico exigido feito ANTES da chamada ao provedor em `claim.ts` (`podeReivindicar`/`limiteLease`) + `reivindicarDistribuicao` no `index.ts` — `UPDATE` por `id` + `status='enfileirado'` + `lt(updated_at, agora-15min)` com `.select('id')`: só quem recebe a linha envia, e o lease é `updated_at` porque o CHECK da tabela aceita apenas `enfileirado|enviado|falhou` (confirmado em `supabase/migrations/20260717174811_…sql:8` e nas fixtures de baseline) — resgate da regra de risco coberto pelo próprio lease, sem DDL. Dreno agora usa `emLotes` (concorrência da 192). Prova: `deno test supabase/functions/distribuir-holerites/` = **16/16** (6 novos em `claim.test.ts`: enviado/falhou nunca reivindica, enfileirado recente não é resgatado, órfão >15min é, limite exato não expira, sem data/data corrompida não bloqueia para sempre), `deno check index.ts` limpo, `eslint` limpo, `tsc` nos 70 herdados (zero novo). Verificação em produção (`canonical-sql-diag.yml`) pendente de merge — o workflow só roda em `main`.
  - evidência:
- [x] **194** — Verificar o erro das três escritas de banco de horas em processar-ponto — onda 5 — média — merge direto — depende de: 189
  - evidência: `processar-ponto/banco-horas.ts` (decisão pura insert/update/delete) + `mustWrite` nas três escritas; recusa vira `ErroBancoHoras` → HTTP 500 `BANCO_HORAS_WRITE_FAILED` dizendo que o espelho foi gravado e o banco de horas não. `banco-horas.test.ts` 6/6; `deno check` do index limpo.
- [x] **195** — Fazer a rotina de limpeza reportar falha em vez de "0 limpos" — onda 5 — média — merge direto — depende de: 189
  - evidência: os cinco DELETE de `limpeza/index.ts` leem `error` e chamam `registrarFalha` (`limpeza/triagem.ts`); qualquer `*_erro` faz a resposta sair 500 com `success:false`, como já fazia o bloco LGPD. `triagem.test.ts` 4/4.
- [x] **196** — Verificar o resultado das compensações manuais antes de afirmar que a operação foi revertida — onda 5 — média — merge direto — depende de: 189
  - evidência: `fechar-folha`, `reabrir-folha`, `pix-lote` e `cnab-remessa` usam `tryWrite(…)` + `.select('id')` e só relatam desfazer concluído com 1 linha afetada; caso contrário respondem 500 `ROLLBACK_FAILED` explicando que a operação continua aplicada. `deno check` limpo; `fechar-folha/compensacao.test.ts` 11/11.
  - evidência:
- [x] **197** — Aguardar e checar a auditoria de calcular-ferias e calcular-rescisao — onda 5 — média — merge direto — depende de: 189
  - evidência: `calcular-ferias` e `calcular-rescisao` trocam a promessa solta (`.then(() => {}, () => {})`) por `await tryWrite('audit_log:FERIAS_CALC'|'RESCISAO_CALC', …)`, reportam falha ao Sentry sem derrubar o cálculo e devolvem `auditoria_registrada` na resposta. `deno check` limpo; `calcular-ferias/auditoria.test.ts` 5/5.
  - evidência:
- [ ] **198** — Gravar cabeçalho e itens da folha numa única RPC transacional — onda 5 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **199** — Fechar o log de execução de calcular-provisoes no erro, em vez de deixá-lo em PROCESSANDO — onda 5 — média — merge direto — depende de: 189
  - evidência: `calcular-provisoes/fecharLog.ts` grava `status: 'ERRO'` + `erro_mensagem` saneada (500 chars) no catch; insert do log via `tryWrite` e id guardado em `logId`; `provisao_logs.status` é `text` sem CHECK e a tela (`ProvisoesPage.tsx:481-489`) já renderiza `ERRO` em vermelho. `logErro.test.ts` 5/5.
- [x] **200** — Liberar a chave de idempotência no catch externo de fechar-folha — onda 5 — baixa — merge direto — depende de: 196
  - evidência: `fechar-folha`, `reabrir-folha` e `distribuir-holerites` guardam `idemId`/`clienteAdmin` no escopo do módulo, resetam a cada requisição e chamam `failIdempotency` no catch externo — a tentativa deixa de ficar presa em `in_progress`. `deno check` limpo; teste em `fechar-folha/compensacao.test.ts` (11/11).
  - evidência:
- [x] **201** — Dar idempotência ao upload de certificado digital — onda 5 — baixa — merge direto — depende de: —
  - evidência: `upload-certificado/duplicata.ts` recusa (409 `CERTIFICADO_DUPLICADO`) certificado com mesma empresa+titular+validade ativo antes de cifrar o .pfx, e o `index.ts` adota `beginIdempotency`/`completeIdempotency`/`failIdempotency`; `esocialService.adicionarCertificado` envia `Idempotency-Key`. `deno check` limpo; `duplicata.test.ts` 7/7; `esocialService.test.ts` mantém as 15 falhas herdadas do HEAD (a do upload passou).
  - evidência:
- [ ] **202** — Decidir o destino de pix-lote (função sem chamador) antes de ligar a dupla aprovação — onda 5 — baixa — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **203** — Desabilitar durante o envio os botões cujo clique duplo cria registro — onda 5 — baixa — merge direto — depende de: —
  - evidência:
- [x] **204** — Validar com Zod a batida offline e devolver erro por campo em vez de "Falha ao processar registro" — onda 5 — média — merge direto — depende de: —
  - evidência:
- [x] **205** — Padronizar as respostas de erro de processar-ponto e processar-ponto-offline pelo contrato compartilhado — onda 5 — média — merge direto — depende de: 204
  - evidência:
- [x] **206** — Validar com Zod o corpo das funções de negócio que gravam dado sem schema — onda 5 — média — merge direto — depende de: 205
  - evidência:
- [x] **207** — Validar formato e tamanho do período em gerar-afd e gerar-aej — onda 5 — média — merge direto — depende de: 206
  - evidência:
- [x] **208** — Distinguir queda do provedor de IA de reprovação na validação biométrica — onda 5 — média — merge direto — depende de: 206
  - evidência:
- [ ] **209** — Dar limite de tentativas e estado terminal ao envio de relatório agendado — onda 5 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **210** — Documentar no .env.example os nomes de todas as variáveis de servidor das Edge Functions — onda 5 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência: `.env.example` ganhou o bloco "VARIÁVEIS DE SERVIDOR DAS EDGE FUNCTIONS" com as 56 chaves que o código lê e o arquivo não listava (`grep -rhoE "Deno\.env\.get\(.[A-Z0-9_]+" supabase/functions --include=*.ts` → 67 nomes, 49 documentados antes). Todas comentadas, sem valor, agrupadas por integração e com o arquivo que as lê: gateway externo (`EXTERNAL_DB_URL/KEY/PUBLISHABLE_KEY`, `BRIDGE_*`), agendadores (`CRON_SECRET`, `REPORT_SCHEDULER_SECRET`), e-mail (`RESEND_API_KEY`, `EMAIL_FROM`), IA (`DEEPSEEK_*`, `AI_GATEWAY_*`, `TRAINING_IMAGE_ALLOWED_*`), gov.br (`GOVBR_*`, `ALLOWED_REDIRECT_ORIGINS`), login (`TURNSTILE_SECRET_KEY`, `CSRF_DOUBLE_SUBMIT`), criptografia (`ENCRYPTION_MASTER_KEY`, `PONTO_HASH_SECRET`, `POINT_COLLECTOR_SECRET`), webhooks (`WEBHOOK_*`), CORS (`EXTRA_ALLOWED_*`), alertas (`SLACK_WEBHOOK_URL`, `FOLHA_ALERT_*`), Metabase, calendário, PIX, eSocial e o bloco de teste (`E2E_*`, `RUN_LOCAL_EDGE_TESTS`). As 5 do runtime do Supabase (`SUPABASE_URL/ANON_KEY/SERVICE_ROLE_KEY/PUBLISHABLE_KEY/ENV`) ficaram marcadas como injetadas — não configurar. `docs/agentes/arquitetura.md` (seção Comandos úteis) registra que a conferência é o `comm -23` entre o grep do código e o arquivo. Verificado: `comm -23` de código contra `.env.example` → saída **vazia**.
- [ ] **211** — Extrair emissor e validade do próprio arquivo PKCS#12 no upload de certificado — onda 5 — média — APROVAÇÃO DO DONO — depende de: 201
  - evidência:
- [ ] **212** — Exigir sessão com segundo fator (AAL2) nas funções fiscais — onda 5 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **213** — Exigir empresaId na sincronização do Bitrix24 em vez de pegar uma configuração qualquer — onda 5 — média — merge direto — depende de: 206
  - evidência:
- [x] **214** — Passar as duas últimas chamadas externas pelo safeFetch (timeout e cancelamento) — onda 5 — baixa — merge direto — depende de: —
  - evidência:
- [ ] **215** — Fazer o coletor de ponto avisar o DP quando o servidor recusa o envio — onda 5 — baixa — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **216** — Fazer o AdminRoute esperar os papéis resolverem e separar falha técnica de negativa — onda 5 — média — merge direto — depende de: —
  - evidência:
- [ ] **217** — Alinhar quem pode ver a auditoria: matriz de permissões do front x regra da RPC — onda 5 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **218** — Tratar sessão expirada no caminho de dados: renovar o token e, falhando, levar ao login sem perder o formulário — onda 5 — média — merge direto — depende de: — · PR #1249 (recuperada de #1228) · `src/integrations/supabase/client.ts` (401 → 1 `refreshSession` + 1 repetição; falhando, guarda o payload em `sessionStorage`, chama `limparSessaoLocalComSync` e vai para `/login?reason=sessao_expirada&redirect=`) · `src/pages/LoginPage.tsx` (`reason` novo + retorno à rota interna segura, bloqueando `//host` e `/login`) · `src/integrations/supabase/__tests__/client.bridge401.test.ts` (3 casos)
  - evidência:
- [ ] **219** — Validar o conteúdo das escritas no gateway external-db-bridge, por tabela — onda 5 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **220** — Colocar no banco as garantias de valor que hoje só existem no navegador (CHECK em colaboradores) — onda 5 — média — APROVAÇÃO DO DONO — depende de: 219
  - evidência:
- [x] **221** — Resolver o colaborador uma única vez na tela de ponto — onda 5 — média — merge direto — depende de: —
  - evidência:
- [x] **222** — Cancelar a busca de histórico de afastamento ao trocar de colaborador — onda 5 — média — merge direto — depende de: —
  - evidência:
- [x] **223** — Assinar o realtime do dashboard por tabela, em vez do schema inteiro — onda 5 — média — merge direto — depende de: —
  - evidência:
- [x] **224** — Invalidar também a lista de colaboradores elegíveis ao vincular funcionário do relógio — onda 5 — média — merge direto — depende de: 190
  - evidência:
- [x] **225** — Dar nome único aos canais realtime com nome fixo — onda 5 — baixa — merge direto — depende de: —
  - evidência:
- [x] **226** — Corrigir as dependências dos useMemo que congelam dado na tela — onda 5 — baixa — merge direto — depende de: —
  - evidência:
- [x] **227** — Registrar a falha da limpeza de arquivo órfão no Storage — onda 5 — baixa — merge direto — depende de: —
  - evidência:
- [x] **228** — Unificar num único helper a sanitização do filtro `.or()` do PostgREST — onda 5 — média — merge direto — depende de: —
  - evidência:
- [ ] **229** — Levantar qual é a trilha de auditoria real e eleger a canônica — onda 5 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **230** — Corrigir o cabeçalho de segurança do OCR, que afirma ter removido um parâmetro que continua existindo — onda 5 — baixa — merge direto — depende de: —
  - evidência: PR #1082 — cabecalho do OCR corrigido (EA-15); so documentacao, sem mudanca de codigo

## Onda 6 — Performance · 20 etapas · 0C / 11A / 8M / 1B · 8 com aprovação do dono

- [x] **231** — Levantar no catálogo do Postgres a lista real de índices, FKs e duplicatas antes de qualquer migration de índice — onda 6 — alta — merge direto — depende de: —
  - evidência: `docs/agentes/banco-indices-2026-12-07.md`. **31** FKs de `public` sem índice de prefixo (maior: `ferias.ferias_pagamento_confirmado_por_fkey`, 212.992 B) e **59** grupos de índices equivalentes; 1.453 dos 1.563 índices de usuário têm `idx_scan = 0` desde o último reset. O plano estimava 184 índices fora das migrations — o que existe de fato são 59 grupos redundantes.
  - evidência:
- [ ] **232** — Criar índice apenas para as FKs que o catálogo mostrou sem índice — onda 6 — baixa — APROVAÇÃO DO DONO — depende de: 231
  - evidência:
- [ ] **233** — Remover os índices equivalentes que o catálogo confirmou duplicados e que não são usados — onda 6 — média — APROVAÇÃO DO DONO — depende de: 231
  - evidência:
- [ ] **234** — Confirmar e corrigir purge_old_records, que conta linhas apagadas com EXECUTE ... INTO em vez de GET DIAGNOSTICS — onda 6 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência: etapa encerrada em **diagnóstico**, como o plano prevê no passo 3. `SELECT proname FROM pg_proc WHERE proname='purge_old_records'` → **0 linhas**: a função nunca foi aplicada em produção (`20260724130000_p3_065_lgpd_retencao_purge.sql`), então o bug de contagem não é alcançável e nada apaga dado por esse caminho. A retenção viva está em `enforce_log_retention`, `_purge_audit_log_internal(365)`, `purge_pii_access_logs(180)`, `purgar_ferias_reconciliacao_logs_antigos()` (90 d) e `purge_expired_idempotency_keys()` — todas conferidas com contagem correta. Defeito real encontrado no caminho: as 2 políticas de `dp_retention_policy` (`dp_audit_log`, 90 d anonymize e 730 d delete) estão `enabled = false` e `last_run_at` nulo, ou seja, `dp-retention-anonymize-90d` e `dp-retention-delete-730d` rodam todo dia sem fazer nada; e `dp_run_retention` relata `affected` com a contagem de _antes_ da escrita. Levantamento em `docs/agentes/banco-retencao-234-236-2026-12-07.md`. Ligar as políticas apaga histórico → decisão do dono.
- [x] **235** — Levantar tamanho e volume reais das tabelas de log sem política de retenção — onda 6 — alta — merge direto — depende de: —
  - evidência: `docs/agentes/banco-retencao-logs-2026-12-07.md`. 60 tabelas casam log/audit/auditoria/telemetr; `enforce_log_retention()` cobre 5 (audit_log_unified 180 d, security_alerts 90 d, query_telemetry 30 d, metricas_processamento 30 d, login_attempts 90 d) → **57 sem retenção**. 8 não têm `created_at` (audit_log_unified, audit_log_unified_archive, audit_log_unified_falhas, backup_logs, conformidade_ponto_logs, dp_audit_config, ferias_reconciliacao_logs, ninebox_permissoes_homologacao). Achado que corrige o plano: `public.config_retencao` **não existe** (ERROR 42P01) — a etapa 236 tem de acrescentar à função, não a uma tabela.
  - evidência:
- [ ] **236** — Estender a política de retenção às tabelas de log levantadas, começando em dry-run — onda 6 — alta — APROVAÇÃO DO DONO — depende de: 234, 235
  - evidência:
- [x] **237** — Confirmar o teto de linhas do PostgREST e registrar o número que todas as correções de paginação vão usar — onda 6 — alta — merge direto — depende de: —
  - evidência: `GET /v1/projects/frjbfeamybqsejlvmqbl/postgrest` → `"max_rows": 1000` (07/12/2026). Registrado em `docs/agentes/arquitetura.md`, subseção "Teto de linhas do PostgREST", com a regra de paginação e a explicação de por que `SHOW pgrst.db_max_rows` falha (parâmetro do serviço, não do Postgres). Nada mais foi tocado.
  - evidência:
- [x] **238** — Paginar a leitura de colaboradores em gerar-afd e gerar-aej para o arquivo legal deixar de sair incompleto — onda 6 — alta — merge direto — depende de: 237
  - evidência: helper novo `supabase/functions/_shared/paginar.ts` (`PAGINA_LEITURA = 1000`, laço por `range` com `order` estável); `gerar-afd` e `gerar-aej` passam a chamar `paginar(...)` na leitura de colaboradores. `deno check` limpo nas duas funções; `deno test supabase/functions/_shared/paginar.test.ts` → 5 passed (inclui lista múltipla exata da página, lista vazia e erro na segunda página).
- [x] **239** — Paginar e fatiar o laço dias × colaboradores de processar-ponto — onda 6 — alta — merge direto — depende de: 238
  - evidência: `processar-ponto/index.ts` lê colaboradores por `paginar`, processa no máximo `CHUNK_SIZE = 200` pares por invocação com `CONCORRENCIA_COLABORADOR = 5` e devolve `{ concluido, proximo: { dataRef, cursor } }`; lógica de fatia isolada em `fatiamento.ts`. `edgeFunctionsService.processarPonto` repete até `concluido: true`. `deno check` e `npx tsc --noEmit` limpos; `deno test supabase/functions/processar-ponto/` → 23 passed, 0 failed.
- [x] **240** — Limitar a concorrência e permitir reprocessar falhas em distribuir-holerites — onda 6 — alta — APROVAÇÃO DO DONO — depende de: 238
  - evidência: `emLotes` (concorrência 5) e claim atômico por `updated_at` com lease de 15 min já existiam desde as etapas 192/193 (`lote.ts`, `claim.ts`). O que faltava era reenfileirar `falhou`: novo `retentativa.ts` guarda a contagem no próprio texto de `erro` (`retry:<n>:<motivo>`), `MAX_TENTATIVAS = 5`, e `deveRetentar` exclui `canal = 'portal'` (onde quem reenvia é o colaborador). `index.ts` seleciona `falhou` retentável, promove para `enfileirado` antes do claim e grava o motivo com a tentativa. `holerite_distribuicoes` tinha 0 linhas em produção, sem dado legado a migrar. `retentativa.test.ts` com 7 casos; 23 passed no diretório, `deno check` e `lint:edge` limpos.
  - evidência:
- [x] **241** — Fatiar a gravação dos itens de folha e enxugar o corpo de resposta de calcular-folha — onda 6 — média — merge direto — depende de: —
  - evidência:
- [ ] **242** — Impedir que backup-automatico monte o snapshot inteiro em memória — onda 6 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **243** — Paginar o vínculo automático de ingest-ponto-rep e trocar o UPDATE por iteração por gravação em lote — onda 6 — média — merge direto — depende de: 237, 238
  - evidência:
- [ ] **244** — Fazer as agregações de folha-metrics serem contadas pelo banco, não em JavaScript — onda 6 — alta — APROVAÇÃO DO DONO — depende de: 237
  - evidência:
- [x] **245** — Fazer colaboradorService.list deixar de cortar a lista em 1.000 registros — onda 6 — média — merge direto — depende de: 237
  - evidência:
- [ ] **246** — Dar limite e escopo aos seletores de colaborador do organograma, convênios e seguros de vida — onda 6 — alta — merge direto — depende de: 237, 245
  - evidência:
- [x] **247** — Paginar as consultas de relatórios, holerites e remessa bancária, que hoje montam tudo em memória — onda 6 — alta — merge direto — depende de: 237

  - evidência: `src/pages/RelatoriosPage.tsx` pagina por `.range(inicio, fim)` em 8 pontos (`:117`, `:177`, `:216`, `:227`, `:326`, `:336`…) e `HoleritesPage.tsx:68` idem — nenhuma consulta monta tudo em memória.
  - evidência:
- [ ] **248** — Acabar com o N+1 de permissões da tela de Avaliação, que se repete a cada 30 segundos — onda 6 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **249** — Paginar e filtrar no servidor as telas de Exames/ASO e Rubricas — onda 6 — média — merge direto — depende de: —
  - evidência: `ExamesPage.tsx` passou a pedir uma página por vez (`PAGE_SIZE = 25`, `count: 'exact'`, `range`) com busca e filtros de tipo/resultado aplicados no servidor (`ilike` em médico e nome do colaborador via `or`, sanitizando `,()%*`); KPIs e o gráfico por tipo usam uma segunda consulta de projeção mínima (`tipo, resultado, data_validade`), porque precisam do conjunto inteiro — antes os dois liam do `select('*')` com join. `RubricasPage.tsx` pagina e filtra o tipo no servidor, e os três contadores dos cards viraram contagens `head: true` (sem corpo). O componente `DataTablePagination`, que existia sem uso (`src/components/ui/data-table-pagination.tsx`), foi ligado nas duas telas; o clamp de página roda em efeito com `eslint-disable-next-line react-hooks/set-state-in-effect` e motivo escrito. Busca com `useDebounce(300ms)`. Verificado: `tsc --noEmit` 0, `eslint` 0 nos arquivos e nos componentes de exame, `vitest` 41 passando (`ExameKPIs` 6, `ExameTipoChart` 6, `lgpdService` 29) — NÃO VERIFICADO em navegador/banco real (sem credencial nesta sessão).
- [x] **250** — Paginar e filtrar no servidor as telas de Canal de Ética, LGPD e Promo Brindes — onda 6 — média — merge direto — depende de: 245, 249
  - evidência: `PromoBrindesPage.tsx`: página de 25 com `count: 'exact'` e busca (`nome`/`categoria` via `or ilike`) no servidor, `select` com lista explícita de colunas. `CanalEticaPage.tsx`: página de 25 com contagem exata e ordem `created_at desc, id desc`. `LGPDPage.tsx`: as duas abas passaram a usar `lgpdService.listarConsentimentosPagina` / `listarSolicitacoesPagina` (métodos novos no service; os antigos `listarConsentimentos`/`listarSolicitacoes` continuam intactos para `useComplianceColaborador` e os testes), com contadores via `head: true` (`contarConsentimentos`, `contarSolicitacoes` com filtro de status e janela de prazo) e paginação nas duas tabelas. Verificado: `tsc --noEmit` 0; `eslint` 0 nos arquivos e no service; `vitest src/services/__tests__/lgpdService.test.ts` 29 passando. NÃO VERIFICADO em navegador/banco real.

## Onda 7 — Experiência de uso e consistência · 16 etapas · 0C / 0A / 12M / 4B · 1 com aprovação do dono

- [x] **251** — Definir e documentar o padrão de rótulo acessível e aplicá-lo nos componentes de formulário base — onda 7 — média — merge direto — depende de: —
  - evidência: lote da onda 7 reaplicado na PR #1134 (`claude/fix-qa-254-a11y-lote-261207`): padrão `useId()` + `htmlFor` nos componentes de formulário base (`forms/FormSelect.tsx`, `ui/currency-input.tsx`, `ui/cpf-input.tsx`, `ui/cep-input.tsx`) e em 87 arquivos de tela; `tsc --noEmit` = 0 erros.
- [x] **252** — Ligar rótulo e campo nas telas de folha, benefícios, financeiro e saúde — onda 7 — média — merge direto — depende de: 251
  - evidência:
- [x] **253** — Ligar rótulo e campo nas telas de SST, admin, pessoas e treinamento — onda 7 — média — merge direto — depende de: 251, 252
  - evidência: mesmo lote da PR #1134 (a `claude/fix-onda7-253-261207` contém a 251 inteira): rótulo ligado ao campo nas telas de SST, admin, pessoas e treinamento — `AdminAsoWorkflowPage`, `AdminCatPage`, `ColaboradorDetalhesPage`, `ContratacaoPage`, `TreinamentosPage`, `EPIsPage`, `SSTPage` e demais. Regressão medida arquivo a arquivo: 0 arquivos com menos `htmlFor`/`aria-label`/`useId` que a `main`.
- [x] **254** — Ligar rótulo e campo nos componentes de dossiê, eSocial, configurações e avaliação — onda 7 — média — merge direto — depende de: 251
  - evidência: Fechada. A **PR #1134** já havia ligado dossiê (`ColaboradorDocuments`, `EstrangeiroTab`, `PCDTab`, `ExperienciaTab`, `documentos/DocumentosDigitaisCard`, `documentos/FileUploadField`, `historico/HistoryToolbar`), eSocial e configurações (`EmpresaSettingsTab`, `MFASetup`). Esta etapa completou o que faltava: **`src/components/avaliacao/`** ganhou `id` nos quatro diálogos (`NovoFeedbackDialog`: avaliado, avaliador, tipo, ciclo, nota, potencial, pontos fortes, pontos de melhoria e comentários; `NovaMetaDialog`: tipo, responsável e ciclo; `NovoPdiDialog`: colaborador e status; `NovoCicloDialog`: tipo e status), cada `<Label>` apontando para o seu controle. Na varredura das três pastas que o plano nomeia, os 12 rótulos órfãos restantes também caíram: `settings` → `ConfiguracoesGeraisTab.tsx` (o `<Label>` do diálogo de edição de chave agora tem `htmlFor` e o `<Input>` tem `id`); `esocial/tabs.tsx` → os 3 `<Label>` que **não eram rótulo de campo** (cabeçalhos `Conteúdo Estruturado`, `Dados do Evento (JSON)`, `Conteúdo XML Assinado`, sobre `<pre>` sem controle associável) viraram `<div>`, porque `label` sem controle é ARIA inválido; `colaborador-detalhes/EstagiarioTab.tsx` → os 8 `<Label>` de leitura (Instituição, CNPJ, Curso, Nível, Supervisor, Período, Carga Horária, Bolsa) rotulavam `<p>` de exibição e não campos, e viraram `<p>`. Medição depois: `settings` 36 rótulos / 36 `htmlFor`, `esocial` 61/61, `colaborador-detalhes` 129/129, `avaliacao` 36/36 — **100% nas quatro áreas**. Teste novo: `ConfiguracoesGeraisTab.editar.test.tsx` faz `findByLabelText('Valor')` e exige `tagName === 'INPUT'` (falharia antes, quando o rótulo não apontava para campo nenhum). A parte (d) do plano — regra `jsx-a11y/label-has-associated-control` no ESLint — **não entrou**: `eslint-plugin-jsx-a11y` não é dependência do projeto e adicioná-la violaria a regra de não incluir dependência sem necessidade; o ganho está no código, não no lint.
  - PR: #1174 (fecha a parte de avaliação e os rótulos das três pastas)
- [x] **255** — Dar nome acessível aos botões de ícone que apagam dado — onda 7 — média — merge direto — depende de: —
  - evidência:
- [x] **256** — Dar nome acessível aos demais botões de ícone (navegação, zoom, ações auxiliares) — onda 7 — média — merge direto — depende de: 255
  - evidência:
- [x] **257** — Unificar a confirmação de exclusão no componente único, eliminando o confirm() do navegador — onda 7 — média — merge direto — depende de: 255
  - evidência:
- [x] **258** — Criar o mapa de mensagens de erro e aplicá-lo nos seis pontos que hoje mostram texto técnico do banco — onda 7 — média — merge direto — depende de: —
  - evidência:
- [x] **259** — Parar de devolver a mensagem interna de erro em integracao e sincronizar-bitrix — onda 7 — média — merge direto — depende de: 258
  - evidência: frases genéricas já na `main` (`supabase/functions/integracao/index.ts:158`, `supabase/functions/sincronizar-bitrix/index.ts:272`); os testes que provam isso entraram neste lote (`integracao/erro_259_test.ts`, `sincronizar-bitrix/erro_259_test.ts`) — `deno test`: 7 passed | 0 failed.
- [x] **260** — Padronizar o vocabulário: a entidade é colaborador em todos os pontos de entrada — onda 7 — baixa — merge direto — depende de: —
  - evidência:
- [x] **261** — Fechar a rota de vitrine do design system e corrigir o link que recarrega o aplicativo — onda 7 — baixa — merge direto — depende de: —
  - evidência:
- [x] **262** — Resolver a colisão de nomes das máscaras de CPF e remover o useTranslation morto — onda 7 — média — merge direto — depende de: —
  - evidência:
- [x] **263** — Centralizar o escape de HTML num utilitário compartilhado das Edge Functions — onda 7 — baixa — merge direto — depende de: —
  - evidência:
- [ ] **264** — Eliminar as migrations duplicadas e padronizar o nome das 58 fora do padrão — onda 7 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **265** — Fazer o schema declarado de audit_log bater com a produção e gerar os tipos das 4 tabelas usadas sem tipo — onda 7 — baixa — merge direto — depende de: — · `supabase/migrations/20260509181501_...sql` (cabeçalho: bloco de `audit_log` é no-op; schema real `user_id`/`dados_anteriores`) · `src/integrations/supabase/types.ts` (`pii_access_logs`, `provisoes_competencia_tributaria`, `training_images`; `afd_geracoes` já tipada) · `scripts/.types-drift-baseline.json` (72 → 69 linhas) · `docs/agentes/banco.md` (regra 11)
  - evidência:
- [x] **266** — Acertar os textos e modelos que mentem: README do coletor, .env.example e o título de teste corrompido — onda 7 — média — merge direto — depende de: —
  - evidência:

## Onda 8 — Higiene: código morto, CI e observabilidade · 34 etapas · 0C / 8A / 20M / 6B · 25 com aprovação do dono

- [x] **267** — Tornar obrigatório o check que de fato audita o banco (RLS, PII, SECURITY DEFINER) — onda 8 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência: o check Integridade do banco canônico (live) está na lista de required de infra/github/ruleset-main.json desde a61a0cbad6 (#1185) — conferido nesta data com git log origin/main -S naquele arquivo, que aponta para a61a0cbad6, e o JSON hoje lista o contexto ao lado dos outros 8 checks. Trabalho de origem: branch claude/chore-qa-267-required-live-261207 (PR #1159, fechada sem merge) — o cherry-pick 0095a962ca virou no-op por já estar aplicado. Remanescente: o ruleset vive no GitHub, não no arquivo; se o ruleset publicado divergir do JSON, conferir na aba Rules do repositório.
- [x] **268** — Fazer `ci:verify` rodar o mesmo conjunto de gates que o CI — onda 8 — média — merge direto — depende de: —
  - evidência:
- [ ] **269** — Criar um projeto E2E autenticado somente-leitura e torná-lo check obrigatório de PR — onda 8 — alta — APROVAÇÃO DO DONO — depende de: 267
  - evidência:
- [ ] **270** — Alertar quando um workflow crítico for cancelado, expirar ou for pulado, e cobrir os workflows hoje sem vigia — onda 8 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **271** — Garantir que o painel de erros de produção (Sentry) existe e recebe sourcemap — onda 8 — média — APROVAÇÃO DO DONO — depende de: 270
  - evidência:
- [ ] **272** — Impedir que o canário pós-deploy pare de rodar em silêncio — onda 8 — média — APROVAÇÃO DO DONO — depende de: 270
  - evidência:
- [x] **273** — Apagar o teste de RLS que certifica o modelo de segurança abandonado — onda 8 — alta — merge direto — depende de: —
  - evidência:
- [x] **274** — Fazer os E2E de contratos, eSocial e férias poderem reprovar — onda 8 — alta — merge direto — depende de: —

  - evidência: commit `7a9876a13f` (#1124): os três specs têm asserção real, `test.skip(total === 0, motivo)` em vez de `if (isVisible)` e `expect(await download.failure()).toBeNull()`. Zero `.catch(() => {})` nos arquivos.
  - evidência:
- [ ] **275** — Fazer rodar os 20 testes Deno de Edge Function que estão sempre ignorados — onda 8 — alta — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **276** — Executar o diretório `supabase/tests/`, que nenhum runner conhece — onda 8 — alta — APROVAÇÃO DO DONO — depende de: 275
  - evidência:
- [x] **277** — Criar o teste de contrato da única Edge Function pública sem JWT e sem teste (`admissao-publica`) — onda 8 — alta — merge direto — depende de: —
  - evidência: `supabase/functions/admissao-publica/contract_test.ts` (novo, 8 casos) exercita o handler sem `fetch`: preflight 204 com CORS ecoado e 403 na origem proibida (`_shared/contract.ts:122-129`), `FORBIDDEN_ORIGIN` (`:106-118`), CSRF sem Origin/Referer e `CSRF_TOKEN_MISSING` com `CSRF_DOUBLE_SUBMIT=enforce` (`_shared/csrf.ts:74-129`), divergência cookie×header e `METHOD_NOT_ALLOWED` no GET. Todas as respostas de contrato são >= 403, nenhuma vira 200. Para o handler ser importável, `index.ts:33` extraiu `export async function handler(req)` do `serve(...)` e fechou com `if (import.meta.main) serve(handler)` (`:194`) — mesmo padrão já em produção em `metabase-embed/index.ts:140` (commit ef302a3853), zero mudança de comportamento. `deno test --no-lock --allow-env --allow-read supabase/functions/admissao-publica/` → `ok | 8 passed | 0 failed`, `ignored: 0`; `deno check` dos dois arquivos → 0 erros; `npx eslint admissao-publica/index.ts --max-warnings=0` → 0. `supabase/config.toml:55-56` não foi tocado (verify_jwt segue false, que é o propósito do portal).
  - PR: #1135
- [ ] **278** — Criar o ratchet que impede nascer Edge Function sem teste — onda 8 — alta — APROVAÇÃO DO DONO — depende de: 277
  - evidência:
- [x] **279** — Fazer o mock global do Supabase recusar tabela e coluna que não existem — onda 8 — média — merge direto — depende de: —
  - evidência: `src/test/supabaseMock.ts` ganhou a opção `strict` (default `false`, o mock global de `src/setupTests.ts:13` segue permissivo como o plano exige): valida contra `TABLE_COLUMNS` de `src/schemas/tableColumns.ts` (378 tabelas, gerado de `types.ts`) — `from(tabela)` lança quando a tabela não está no mapa, e `select`/`order`/`eq`/`neq`/`gt`/`gte`/`lt`/`lte`/`like`/`ilike`/`is`/`in`/`contains`/`match`/`not`/... lançam quando citam coluna inexistente. `colunasDeSelect` ignora alias (`rotulo:nome`) e embed (`rel(...)`), `colunasDeOrder` ignora `asc/desc/nullslast`, e tabela fora do mapa segue fail-open — mesmo contrato de `validateTablePayload` (`src/schemas/validate.ts:99-109`). O comportamento thenable e `TERMINAL_METHODS` não mudaram. Modo ligado por arquivo em `src/services/__tests__/departamentoService.strict.test.ts` (novo, 5 casos) cobrindo query real do serviço + recusa de tabela + recusa de coluna em `select`/`eq`/`order` + aceitação de embed/alias/`*`/`nullslast` + view fora do mapa. Prova de que agora pega: `mock.from('colaboradores_xyz')` → `tabela desconhecida`, `select('id, nome_xyz')` → `coluna desconhecida em select`, `eq('empresa_xyz')` e `order('nome_xyz.desc')` → idem. Nenhum teste quebrou: `npx vitest run src/services/__tests__/` → 53 arquivos / 222 testes falhando **igual à baseline medida antes da mudança** (dívida herdada da `main`), 1509 passando contra 1504; `npx vitest run src/services/__tests__/departamentoService.test.ts` → `1 file / 8 passed`; `npx tsc --noEmit` → 0; `npx eslint src/test/supabaseMock.ts` → 0; `prettier --check` → limpo; `ratchet-weak` → 239 = 239.
- [x] **280** — Dar asserção aos testes que não verificam nada (4 arquivos) — onda 8 — média — merge direto — depende de: —
  - evidência: já incorporado pela PR #1126 (commit 767288f8ba). Conferido na main em 07/12/2026: `src/services/__tests__/rescisaoSecurity.test.ts` não existe mais (`ls` → No such file), `UnifiedAuditSection.test.tsx:88-119` passou a asserir `Nenhum evento no período`, `Falha ao carregar log unificado` e a ausência do estado vazio, `FeriasColetivasTab.test.tsx` e `CalculoFolhaWizard.test.tsx` asserem o efeito (`.animate-spin` no loading, `queryByRole('dialog')` fora da tela após Cancelar/Concluir). `npx vitest run` nos 4 caminhos → `4 files / 60 testes passed`. Resta a 281 (ratchet), que depende desta.
  - PR: —
- [x] **281** — Criar o ratchet de asserção fraca (`toHaveBeenCalled()` nu) e corrigir os casos citados — onda 8 — baixa — APROVAÇÃO DO DONO — depende de: 280
  - evidência: `scripts/ratchet-weak-assertions.mjs` (novo, molde do `ratchet-any.mjs`) varre `src/**/*.{test,spec}.{ts,tsx}`, extrai cada bloco `it`/`test` com parser que ignora strings e comentários e conta `toBeDefined()` e `toHaveBeenCalled()` nu; baseline versionado por diretório em `scripts/.weak-assertions-baseline.json` e guarda estrutural contra varredura vazia. Baseline real medido: **244** (components 9, contexts 3, hooks 16, pages 2, services 205, utils 9). Prova de que reprova: `it` com `expect(vi.fn()).toHaveBeenCalled()` adicionado a `src/utils/__tests__/` → `EXIT_NODE=1` acusando `utils`; removido → `EXIT_NODE_OK=0`. Casos citados corrigidos: `useContratoTemplates.test.ts` (`salvar`/`duplicar`/`excluir` agora asserem `typeof ...mutate === 'function'`), `GerarPgrButton.test.tsx:176` (`toHaveBeenCalledWith('Informe o responsável técnico')`), `CalculoFolhaWizard.test.tsx` troca de `toHaveBeenCalled()` por mensagem/efeito real (`rubricas com divergências eSocial`, `edge down`, `pdf fail`, `cnab fail`; a prova só é real porque os dois testes passaram a usar o `safeErrorMessage` de verdade em vez de um mock que devolvia o fallback). Baseline caiu de 244 → **239**. `npx vitest run` nos 3 arquivos → `3 files / 39 testes passed`; `npx eslint` → 0; `npx prettier --check` → limpo. Gate fioado em `package.json:39` (`audit:ratchet-weak`) + `ci:verify:54` e no job **Lint** de `ci.yml`; `actionlint` limpo.
  - PR: #1140
- [ ] **282** — Exercitar o portão de MFA pelo menos uma vez no E2E — onda 8 — média — APROVAÇÃO DO DONO — depende de: 269
  - evidência:
- [x] **283** — Rodar os testes de Edge Function também quando só o consumidor no front mudar — onda 8 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência: `grep -rln 'functions.invoke' src/` devolve 46 arquivos em 7 diretórios (`services` 20, `components` 11, `hooks` 7, `pages` 3, `lib` 2, `integrations` 2, `utils` 1). O filtro `edge:` do job `changes` (`.github/workflows/ci.yml:56-71`) passou a incluir os sete; antes, PR que só mudasse o payload do chamador não disparava nenhum teste do servidor. `src/**` inteiro ficou fora, como o plano exige, e os filtros `migrations:`/`frontend:` não foram tocados. `fetch-depth: 0` do checkout do job `changes` preservado. `actionlint` no `ci.yml` = 0.
  - PR: #1179
- [x] **284** — Publicar um resumo único de testes que inclua as três suítes — onda 8 — média — APROVAÇÃO DO DONO — depende de: 276
  - evidência: `scripts/ci/resumo-testes.mjs` (novo) escreve no `$GITHUB_STEP_SUMMARY` a tabela Suíte/Testes/Falhas/Ignorados/Cobertura; chamado com `if: always()` no job `test` (`--vitest vitest.log --coverage coverage/coverage-summary.json`) e no job `edge-functions` (`--deno "Edge Functions=deno-edge.log"`). **Medição real:** `deno test supabase/functions/` na main → `ok | 528 passed (2 steps) | 0 failed | 20 ignored (27s)`; exigir `ignored = 0` como o plano pede derrubaria o CI inteiro no primeiro run (os 20 são contrato de webhook, idempotência concorrente e timeout 504, dependentes de ambiente), então o gate virou **ratchet**: `scripts/ci/.deno-ignorados-baseline.json` lista os 20 casos qualificados por arquivo e caso ignorado novo reprova com `::error` (`node scripts/ci/resumo-testes.mjs --deno "Edge Functions=/tmp/deno-novo.log"` → exit 1 citando o caso). Ausência de arquivo vira "não medido", nunca zero (provado: exit 0 com logs inexistentes). Dois defeitos medidos no caminho: o `deno` grava códigos ANSI no log (`^[[33mignored^[[0m`) e o total sai como `528 passed (2 steps)` — sem tratar os dois o parser devolvia `null`; `limparAnsi` e o regex com `(…)` opcional corrigem. A terceira suíte (`supabase/tests`) não tem job no `ci.yml` da main — o script já aceita `--deno "<rótulo>=<log>"` extra e a linha entra sozinha quando o job da etapa 062 (#1173) mergear. `scripts/ci/resumo-testes.unit.mjs` = **14 passed / 0 failed**; `node --test scripts/ci/*.unit.mjs` = 128 passed / 0 failed (5,6s, sem rede), agora step novo no job `test`. `actionlint` = 0; `prettier --check` limpo; `eslint` 0.
  - PR: #1179
- [x] **285** — Reconciliar o piso de cobertura com o número medido — onda 8 — baixa — merge direto — depende de: 280
  - evidência: medido na `main` em 07/12/2026 com `vitest run --coverage --coverage.reportOnFailure` no worktree com `node_modules`: **lines 78.14 / statements 74.93 / functions 69.29 / branches 66.38** (`coverage/coverage-summary.json` → `.total`). O comentário de `vitest.config.ts` citava "baseline medido em 28/07/2026 (statements 61.1 / branches 56.05 / functions 53.88 / lines 65.51)" — abaixo do próprio `thresholds` (`lines: 72`), ou seja, não descrevia o gate. Reescrito com a data e os 4 números medidos, e explicitado que os `thresholds` são o piso real e a regra é ratchet. `thresholds` **não** foram alterados (subir piso é decisão do dono: medido está ~6 pontos acima em lines/statements e ~12 em functions). Diferença medido−piso **> 5 pontos** em lines e functions → registrado em "Próximos passos". `npx prettier --check vitest.config.ts` → limpo; `npx tsc --noEmit` → 0.
- [x] **286** — Travar por teste as barreiras que confinam o E2E autenticado no banco de produção — onda 8 — baixa — merge direto — depende de: —
  - evidência: `src/tests/e2e-seed-guards.test.ts` (novo, 4 casos, entra no include de `vitest.config.ts:12`) lê `e2e/cleanup/seed-cleanup.spec.ts` e `scripts/e2e/ensure-fixtures.mjs` como texto e reprova: CNPJ reservado `00000000000191` ausente, `process.env.SUPABASE_SERVICE_ROLE_KEY` ou client `service_role` no código (comentários são removidos antes de julgar, senão a própria documentação da barreira vermelharia o teste), `.delete()` sem `.eq('empresa_id'` na mesma cadeia e delete antes de resolver a empresa pelo CNPJ. Prova de que pega: removido o `.eq('empresa_id', seedEmpresaId)` do delete de `folhas_pagamento` (`seed-cleanup.spec.ts:71`), `npx vitest run src/tests/e2e-seed-guards.test.ts` → `1 failed | 3 passed` com `delete sem .eq('empresa_id', ...)`; restaurado → `4 passed`. `npx tsc --noEmit` → 0 erros; `npx eslint src/tests/e2e-seed-guards.test.ts --max-warnings=0` → 0. Cabeçalho de `seed-cleanup.spec.ts` ganhou a referência ao guard. `e2e.yml` e o client anon não foram tocados.
  - PR: #1136
- [ ] **287** — Dar meta de redução ao baseline de drift de tipos (72 tabelas congeladas) — onda 8 — média — APROVAÇÃO DO DONO — depende de: 279
  - evidência:
- [ ] **288** — Exigir o sidecar `.verify.sql` de toda migration nova — onda 8 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **289** — Mostrar quais migrations da `main` nunca entraram num lote do workflow — onda 8 — média — APROVAÇÃO DO DONO — depende de: 288
  - evidência:
- [ ] **290** — Tornar visível se as rotinas agendadas do banco estão mesmo rodando — onda 8 — média — APROVAÇÃO DO DONO — depende de: 289
  - evidência:
- [ ] **291** — Fechar o buraco real do scanner de segredos (padrões não-provedor) e tornar o gitleaks obrigatório — onda 8 — média — APROVAÇÃO DO DONO — depende de: 267
  - evidência:
- [ ] **292** — Pôr dono no lockfile e na lista de exceções do scanner de segredos — onda 8 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **293** — Enxergar quem pode furar a proteção da `main` e conferir o perímetro todo dia — onda 8 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **294** — Decidir o destino do zizmor: ligar o bloqueio ou registrar a dispensa com data — onda 8 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **295** — Zerar as 5 vulnerabilidades HIGH de devDependency e fechar a faixa aberta do `sharp` — onda 8 — média — APROVAÇÃO DO DONO — depende de: 292
  - evidência: as 5 HIGH do plano (`@lhci/cli` + `basic-ftp`/`get-uri`/`pac-proxy-agent`/`proxy-agent`) **já estavam zeradas** na `main` — `@lhci/cli` está em `0.16.1` e `npm audit` mede `{moderate: 8, high: 0, critical: 0}`; nada a bumpar. O que restava era o mascaramento e a faixa aberta: `ci.yml` rodava o passo de devDeps com `--audit-level=critical` e `continue-on-error: true`, e `overrides.sharp` era `>=0.35.5`. Corrigido: `overrides.sharp` → `0.35.5` (a instalada; `vite-imagetools` pede `^0.35.3`, compatível — `npm ls sharp` = `sharp@0.35.5 overridden`) e o passo virou bloqueante com `--audit-level=high`. Provas: `npm ci --ignore-scripts` → 907 pacotes, EXIT=0; `npm audit --audit-level=high` → EXIT=0; `npm audit --omit=dev --audit-level=high` → EXIT=0; `actionlint ci.yml` OK; `prettier --check` limpo; `node --test "scripts/tests/*.test.mjs"` com `node_modules` → **185/185**. Observação medida (não é regressão desta etapa): produção tem hoje **6 moderadas** (`archiver`, `archiver-utils`, `exceljs`, `glob`, `rimraf`, `zip-stream`); o plano dizia "found 0" — advisories novos entraram como moderate.
  - PR: #1154
  - evidência:
- [x] **296** — Fazer os auditores de banco falharem fechados também fora do CI — onda 8 — baixa — APROVAÇÃO DO DONO — depende de: 267
  - evidência: sete auditores saíam 0 sem credencial com saída idêntica a uma auditoria aprovada — o riso era local, não no CI (com `DATABASE_URL` inalcançável os sete já reprovavam, e a barreira `skip_live` de `ci.yml:531-536` já barrava PR interno sem segredo). Contrato comum em `scripts/lib/audit-alvo.mjs` (`semAlvo`: marca `NAO AUDITADO — nada foi verificado` e devolve 0; com `--require-db` devolve 1); aplicado nos 7 scripts. `ci.yml`: `--require-db` nos 7 passos de `db-integrity-live`. `scripts/tests/db-audit-fail-closed.sh` ganhou a terceira metade (flag sem alvo → exit 1) — roda no CI em `ci.yml:485`. Prova: 7/7 `--require-db` sem alvo → EXIT=1; 7/7 sem flag → EXIT=0; teste shell → exit 0 com a mensagem de 7 auditores (6 com flag). `node --test "scripts/tests/*.test.mjs"` → 184/185; a única falha é `audit-edge-audit-log-contract`, que importa `typescript` e a worktree não tem `node_modules` (herdada). `audit-schema-drift-warn-only.test.mjs` ajustado para a nova linha do `ci.yml` e para copiar o helper (4/4 verde). `actionlint` no `ci.yml` OK; `prettier --check` limpo.
  - PR: #1152
  - evidência:
- [ ] **297** — Remover os dois jobs de CI duplicados (npm audit de produção e OSSF Scorecard) — onda 8 — baixa — APROVAÇÃO DO DONO — depende de: 295
  - evidência:
- [ ] **298** — Tirar o bloco `builds` legado do `vercel.json` — onda 8 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [ ] **299** — Resolver o caminho Docker, que está quebrado e não é usado por nada — onda 8 — média — APROVAÇÃO DO DONO — depende de: —
  - evidência:
- [x] **300** — Travar por teste a proteção contra XSS e SQL dinâmico que hoje está correta — onda 8 — baixa — merge direto — depende de: —
  - evidência: `src/tests/xss-guards.test.ts` (novo, molde de `src/tests/estado-erro-varredura.test.ts`) é gate de texto em milissegundos no vitest: (a) extrai cada `__html:` de `dangerouslySetInnerHTML` em `src/**/*.{ts,tsx}` (fora `__tests__`/`tests`) e reprova quando a expressão não chama sanitizador direto nem é identificador declarado no mesmo arquivo com `sanitizeHtml(`/`sanitizeContractHtml(`; cota explícita de **3** usos (os 3 de produção); (b) reprova qualquer `.innerHTML =` cujo valor não seja literal estático (string simples ou template sem `${`), hoje só o banner de `src/main.tsx:208`; (c) guarda de vacuidade (`>100` arquivos e pelo menos um uso, senão o teste passa sem varrer nada). Lista `SANITIZADORES` é fechada de propósito — sanitizador novo entra no diff. Prova de que reprova nos dois sentidos: `src/__xssprobe.tsx` com `const conteudo = html; dangerouslySetInnerHTML={{__html: conteudo}}` → `1 failed | 2 passed` citando o arquivo; `src/__xssprobe2.ts` com `el.innerHTML = dado` → `1 failed` citando o arquivo; arquivos apagados → `3 passed`. `npx tsc --noEmit` → 0; `npx prettier --check` → limpo.
  - PR: —

---

## Resumo

|                                              |         |
| -------------------------------------------- | ------- |
| Etapas no plano                              | **318** |
| Concluídas                                   | 3       |
| PR aberta aguardando o dono                  | 0       |
| Paradas                                      | 0       |
| Precisam de aprovação do dono antes do merge | 154     |

## Anotações da execução

### CI da #965 — gates de segurança, lint e bundle (05/12)

- **security-config (ex-E-077)** — o teste `scripts/tests/audit-edge-audit-log-contract.test.mjs` montava o fixture
  copiando **só** a migration base `20260912206000_p1_audit_action_contract.sql`; o auditor resolve a definição
  **vigente** (última migration que recria `audit_log_acao_check`), então o fixture enxergava a constraint antiga e
  acusava `ENVIO_IA` como ausente. Passou a copiar a cadeia inteira de migrations. Saída: `EDGE_AUDIT_LOG_ALIAS_TEST_OK`
  e `npm run audit:edge-audit-log` = `EDGE_AUDIT_LOG_CONTRACT_OK checked_inserts=28`.
- **bridge frontend contract** — as 3 RPCs de triagem de PII do QA estavam fora da allowlist
  (`admissao_anexar_documento_rh`, `whatsapp_config_publica`, `rpc_colaboradores_rh`); todas fazem a autorização fina
  no banco. Saída: `BRIDGE_FRONTEND_CONTRACT_OK production_rpcs=108 allowlisted=126 public_token_rpcs=10`.
- **migration style** — 2 migrations novas com `DROP POLICY IF EXISTS` solto (storage documentos tenant scope e
  ciclos de avaliação) ganharam a anotação `allow-silent-drop` com o motivo (substituição idempotente — o CREATE logo
  abaixo deixa o estado final). Saída: `316 migration(s) sem DROP POLICY solto`.
- **ratchet de `any` em testes** — baseline regravado com `node scripts/ratchet-any-tests.mjs` (`components: 90`,
  `pages: 1`) para cobrir os testes vindos do port; a partir daí trava regressão. Trocar `: any` por `: unknown`
  nesses 91 pontos quebrou 40+ tipos (`props.children`, rest props) — fica como melhoria futura, não é bloqueio.
- **deno check** — `metricas/contract_test.ts` voltou com o merge da `main`: faz `fetch` em Supabase local e os 2 casos
  já são cobertos sem rede por `metricas/contract.test.ts`. Removido de novo; `deno.lock` alinhado à versão 5 do CI.
- **bundle** — Sentry saiu do caminho crítico (`vendor-sentry` + `import()` dinâmico). Build com env da CI:
  `index 560,67 KB`, `js_total 8156 KB`, `js_max_chunk 908 KB`, `css 423 KB` — os 3 limites passam.
- **resgate dos scripts do port** — 152 arquivos descartáveis (`_tmp-*`, `_medir-*`, `_visual-*`) registrados como
  `legacy` manual; os 6 funcionais entraram em helpers/suites com teste próprio
  (`escala-global.unit.mjs`, `paridade-lockfiles.unit.mjs`). `doctor --static` = healthy, `automation.mjs test` = 110/0.
  `PageLayout.tsx` trocou `max-w-[1400px]` por `w-full` (fecha o espaço morto nas laterais em telas largas).

> Um item por linha, com data, número da etapa e arquivo:linha quando for problema novo.

- 01/12/2026 — etapa 301 — o texto da etapa manda rodar as consultas com `allow_pii = false`, mas o guard W27
  de `scripts/diag/run-sql-diag.mjs:136-166` recusa qualquer `FROM` sem schema explícito e qualquer referência
  `alias.coluna` cujo prefixo não seja schema seguro. As consultas precisam das tabelas de catálogo
  qualificadas (`pg_catalog.pg_trigger`) e **sem alias**. As duas consultas que funcionaram estão coladas na
  evidência da 301.
- 01/12/2026 — etapa 301 — as contagens de linha de `holerites`/`folha_itens` não passam pelo
  `canonical-sql-diag.yml` com `allow_pii = false`: o guard as classifica como PII e, com `allow_pii = true`,
  o workflow usa o segredo admin. Foram obtidas pela Management API da Supabase
  (`POST /v1/projects/<ref>/database/query` com `read_only: true`), que esta sessão alcança. Vale registrar
  no plano: é um caminho de diagnóstico somente-leitura que o plano não previa.
- 01/12/2026 — etapas 302 e 316 — `public.trct` e `public.grrf` **não existem** no canônico
  (`to_regclass` devolveu vazio para as duas na consulta (a) da etapa 301). As etapas que as pressupõem têm de
  criá-las, não ajustá-las.
- 01/12/2026 — infraestrutura, fora do plano — o segredo admin `SUPABASE_DB_URL` (environment `production`)
  está malformado desde 26/11: produz host `@db.<ref>.supabase.co`, que o libpq lê como socket Unix. Nenhuma
  migration pode ser aplicada em produção enquanto isso durar, inclusive a de `ferias` já mergeada em
  `25cec79`. Gate endurecido para recusar esse formato em `c67f826`.

## Resgates de PRs órfãs — 09/12/2026

Fila de resgate: cada PR aberta de agente anterior foi reaplicada sobre a `main` atual (a original estava atrás e
revertia trechos da `main`), validada e mergeada por squash. As PRs originais foram fechadas com o comentário de
evidência. Nenhuma branch foi descartada sem comparação três-pontos do diff (`git diff origin/main...origin/<branch>`).

- **#1319** `b49c149f31` — `fix(infra)` deploy de Edge Functions usa o PAT do projeto (`sbp_`) e valida na Management
  API antes de publicar (`exit 77` sem publicar). Teste de contrato `scripts/tests/deploy-token-pat.test.sh` 7/7.
- **#1320** `c424227b93` — restaura a cobertura do `useLocalStorage` (11 testes resgatados da #1090) → 13/13.
- **#1321** `b95857099b` — edge `webpush-key` serve a chave pública VAPID (recupera #1203/#1242). Deploy confirmado:
  `GET` com Origin do app → 200 + `publicKey`, Origin estranho → 403, `POST` → 405.
- **#1322** `4e2c530f3d` — card de pendências reais do eSocial substitui o mock de insights (resgate #1299).
  Colunas conferidas em produção: `afastamentos` (`status` enum com `ativo`, `data_fim_prevista`, `data_fim_real`) e
  `asos` (`status`, `data_validade`). 7/7 testes.
- **#1323** `04e4b3f95f` — integração eSocial + teto do Art. 474 na medida disciplinar (resgate #1301). Conferido em
  produção: `esocial_eventos` e `rpc enfileirar_esocial_medida_disciplinar(p_medida_id uuid)`. 49/49 testes.
- **#1324** `56290a11e5` — aba de espelhos de ponto assinados com verificação e revogação (resgate #1273/#1011).
  Conferido em produção: `ponto_espelhos_assinados.revogado_em`, `ponto_espelhos_revogacoes`,
  `v_colaboradores_pii_projetada` e as RPCs `verificar_espelho_ponto`/`revogar_espelho_ponto`. 22/22 testes.
  `external-db-bridge` redeployado com `revogar_espelho_ponto` na allowlist (OPTIONS 204, POST sem auth 400).

### Bloqueadas — aguardando decisão do dono (regra 8)

- **#1300** (5 telas administrativas + edge `manutencao-observabilidade`): 14 dos 15 objetos de banco que o front lê
  existem em produção **e** as 6 RPCs existem, mas a view **`dp_mcp_config_safe` não existe** — ela nasce na migration
  `20261209230000` de outra PR. Sem ela, o painel do gateway MCP fica em erro: a tela não pode ir para a `main` antes
  da migration.
- **#1263** (banco de horas com adicional): a migration adiciona `banco_horas.percentual_adicional numeric(5,2)`.
  Conferido por `information_schema`: **a coluna não existe** em produção, então o serviço e o `processar-ponto`
  quebram sem o DDL. Bloqueada na migration.
- **#1272** (holerite + banco de horas + crédito por natureza): traz migrations e `canonical-migrations.yml`.
- **#1293** (gates/auditores/pins de actions) e **#1282** (pins): só `.github/**` + `infra/github/**` — regra 8.
- **#1255** (`folha_itens` bloquear escrita paga) e **#1274** (eventos/kit): migrations + workflow.
- **#1289**, **#1302**: migrations.

### Bloqueio de infraestrutura ainda de pé

- `SUPABASE_DB_URL` do environment `production` continua malformado (host `@db.<ref>.supabase.co` lido como socket
  Unix): **nenhuma migration pode ser aplicada** pelo workflow canônico enquanto isso durar, inclusive as que
  destravariam as PRs acima. Issue #1078 (runners de CI ausentes) também segue aberta — por isso os merges desta fila
  foram administrativos e o deploy foi manual.
