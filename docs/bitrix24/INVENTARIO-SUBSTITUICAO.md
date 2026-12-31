# Inventario da substituicao do Bitrix24

Levantamento exaustivo de toda dependencia do Bitrix24 no repositorio e no banco
canonico (`frjbfeamybqsejlvmqbl`), com o estado medido em 22/12/2026.
Regra do dono: nenhuma funcionalidade que passava pelo Bitrix24 pode ser
perdida; so se remove ou desliga depois que o substituto estiver implementado,
testado e funcionando, e depois que os dados tiverem sido migrados e
conferidos.

## 1. Codigo, integracoes e chamadas de API

| Ponto | Arquivo | Estado | Dependencia viva? |
| --- | --- | --- | --- |
| Edge de sincronismo | `supabase/functions/sincronizar-bitrix/index.ts` | **Descontinuada**: responde HTTP 410 `INTEGRACAO_DESCONTINUADA` com a orientacao de usar Colaboradores/Cargos/Departamentos ou Importacao em Massa | Nao |
| Implementacao antiga | `supabase/functions/sincronizar-bitrix/_legado/implementacao-2025.ts.txt` | Arquivo `.txt`, fora do bundle do Deno | Nao |
| Configuracao | `supabase/functions/sincronizar-bitrix/config.ts` | Metadados de runtime (nome, timeout, rate limit) da edge descontinuada | Nao |
| Teste de erro | `supabase/functions/sincronizar-bitrix/erro_259_test.ts` | Teste do codigo descontinuado | Nao |
| Comentario de contrato | `supabase/functions/integracao/index.ts:125` | Apenas citacao historica no comentario | Nao |
| Sanitizacao de segredo | `supabase/functions/_shared/sanitize.ts` + `.test.ts` | Higiene generica: remove token embutido em URL de erro | Nao (protecao util, sem chamada) |
| `BITRIX_NAO_CONFIGURADO` | `docs/qa/04-PLANO.md:4912` | Texto de plano; o codigo que o emitia esta no `_legado` | Nao |

Nenhum `fetch`/`safeFetch` para `bitrix24.com` ou `rest/<id>/<token>/` existe em
codigo ativo. Nenhuma variavel de ambiente `BITRIX_*` e lida pela aplicacao.

## 2. Banco canonico (medido por `canonical-sql-diag.yml`, read-only)

| Objeto | Quantidade | Situacao |
| --- | --- | --- |
| Tabela `public.bitrix24_config` | **0 linhas** | Vazia; nenhuma linha com `habilitado = true` |
| Tabela `public.bitrix24_sync_logs` | **0 linhas** | Vazia (append-only por 2 gatilhos) |
| Colunas `colaboradores.bitrix_id`, `bitrix_sync_status`, `bitrix_ultima_sync` | **0 de 16** colaboradores com `bitrix_id` | Nenhum vinculo gravado |
| Policies | 3 (`Admins can manage bitrix24_config`, `Admins can view bitrix24_sync_logs`, `bitrix24_sync_logs_insert`) | Só admin; sem leitura/escrita pela aplicacao |
| Gatilhos | 2 (`trg_bitrix24_sync_logs_no_update`, `trg_bitrix24_sync_logs_no_delete`) | Append-only do log |
| Funcoes com `bitrix` no nome | 0 | - |
| Cron jobs com `bitrix` | 0 | - |

**Conclusao de dados:** nao existe dado de Bitrix24 a migrar. As duas tabelas e
as 3 colunas estao vazias no canonico, e o vinculo `colaboradores.bitrix_id`
nunca foi preenchido. Nenhum colaborador, cargo, departamento ou log depende
do Bitrix24 hoje.

## 3. Funcionalidades que passavam pelo Bitrix24 e seus substitutos

| Funcao no Bitrix24 | Substituto no ecossistema | Evidencia |
| --- | --- | --- |
| Cadastro de colaboradores | Modulo Colaboradores do DP (`public.colaboradores`) | 16 registros na tabela canonica, nenhum com `bitrix_id` |
| Cargos | Cadastro de Cargos do DP | - |
| Departamentos | Cadastro de Departamentos do DP | - |
| Carga em massa de equipe | Importacao em Massa | mensagem 410 da edge orienta esse caminho |
| Log de sincronismo | `audit_log` do proprio DP | `bitrix24_sync_logs` vazia, 0 uso |

## 4. Pendencias de limpeza (sem perda funcional)

O que resta e residuo estrutural, nao funcionalidade. A remocao exige DDL em
producao (regra 8) e deve ser feita por migration com sidecar `.verify.sql`:

1. `DROP TABLE public.bitrix24_sync_logs` e `public.bitrix24_config`
   (0 linhas cada, sem chamador no codigo).
2. `ALTER TABLE public.colaboradores DROP COLUMN bitrix_id,
   DROP COLUMN bitrix_sync_status, DROP COLUMN bitrix_ultima_sync`
   (0 de 16 preenchidos).
3. ~~Remover `supabase/functions/sincronizar-bitrix/`~~ **FEITO em 31/12/2026**
   (E118): pasta removida, tag `arquivo/2026-12-31/sincronizar-bitrix-e118`
   com o historico, entrada tirada de `_shared/contratos/registro.ts`, e o
   `docs/MAPA_API.md` / `08-edge-functions.md` atualizados. Falta apagar a
   funcao no projeto Supabase (depende do dono: e deploy).
4. Manter `_shared/sanitize.ts` e seus testes: a higiene contra credencial
   vazada em URL vale para qualquer integracao, nao so para o Bitrix24.

Enquanto essas 4 etapas nao forem aplicadas, **nada mais pode nascer dependendo
do Bitrix24**, e nenhuma das tabelas/colunas residuais pode voltar a ser
escrita.

## 5. Como reproduzir a medicao

```bash
gh workflow run canonical-sql-diag.yml --ref main \
  -f confirm_project_ref=frjbfeamybqsejlvmqbl -f allow_pii=true \
  -f query="SELECT 'bitrix24_config', count(*) FROM public.bitrix24_config UNION ALL SELECT 'bitrix24_sync_logs', count(*) FROM public.bitrix24_sync_logs UNION ALL SELECT 'colaboradores_com_bitrix_id', count(*) FROM public.colaboradores WHERE bitrix_id IS NOT NULL"
```

O workflow roda dentro de transacao read-only com `ROLLBACK` garantido.
