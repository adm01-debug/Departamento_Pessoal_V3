# Rollbacks das migrations

Cada arquivo aqui desfaz **uma** migration de `supabase/migrations/`, com o mesmo
carimbo de versão no nome. São scripts de emergência: **nenhum roda
automaticamente**. O `canonical-migrations.yml` não enxerga esta pasta.

## Como usar

1. Confirme que a migration correspondente está no ledger
   (`supabase_migrations.schema_migrations`) e que o problema é dela.
2. Leia o cabeçalho do arquivo: ele diz exatamente o que reverte e o que **não**
   toca. Nenhum destes scripts apaga dado de negócio.
3. A execução é decisão do dono — DDL em produção é item da regra 8 do fluxo Git
   descrito em `AGENTS.md`.
4. Depois de executar, remova a versão do ledger, senão o `apply` seguinte vai
   pular a migration achando que ela já está aplicada.

## Cobertura atual

| rollback                                                              | migration que desfaz                                                      |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `20261015090000_..._finalizacao_e_potencial.rollback-operacional.sql` | `20261015090000_ninebox_finalizacao_e_potencial.sql` (parte operacional)  |
| `20261015090000_..._finalizacao_e_potencial.rollback-seguranca.sql`   | `20261015090000_ninebox_finalizacao_e_potencial.sql` (parte de segurança) |
| `20261016090000_revoga_insert_direto_rollback.sql`                    | `20261016090000_ninebox_revoga_insert_direto.sql`                         |
| `20261017090000_ninebox_aprovacao_gestor_rollback.sql`                | `20261017090000_ninebox_aprovacao_gestor.sql`                             |
| `20261020090000_ninebox_edicao_feedback_rollback.sql`                 | `20261020090000_ninebox_edicao_feedback.sql`                              |
| `20261021090000_ninebox_aprovacao_confirmada_rollback.sql`            | `20261021090000_ninebox_aprovacao_confirmada.sql`                         |
| `20261022090000_ninebox_conclusao_feedback_autorizada_rollback.sql`   | `20261022090000_ninebox_conclusao_feedback_autorizada.sql`                |
| `20261025090000_ninebox_aprovacao_autoria_rollback.sql`               | `20261025090000_ninebox_aprovacao_autoria.sql`                            |
| `20261027090000_ninebox_reconciliacao_incremental_rollback.sql`       | `20261027090000_ninebox_reconciliacao_incremental.sql`                    |
| `20261028090000_ninebox_justificativa_historico_rollback.sql`         | `20261028090000_ninebox_justificativa_historico.sql`                      |

As dez migrations acima estão aplicadas no projeto canônico `frjbfeamybqsejlvmqbl`.

### Lote 3 — desfazer das migrations de 26 a 28/12/2026

Escritos na mesma PR das migrations. **ORDEM IMPORTA** ao desfazer mais de uma: rode de cima para
baixo, porque cada desfazer devolve funções que a migration seguinte usa.

| rollback                                                    | migration que desfaz                              |
| ----------------------------------------------------------- | ------------------------------------------------- |
| `20261226230000_exclusao_logica_com_trilha_rollback.sql`     | `20261226230000_exclusao_logica_com_trilha.sql`    |
| `20261228100000_estrutura_por_cargo_rollback.sql`            | `20261228100000_estrutura_por_cargo.sql`           |
| `20261228110000_relogio_com_lancamento_no_dia_rollback.sql`  | `20261228110000_relogio_com_lancamento_no_dia.sql` |
| `20261228172000_usa_sistema_e_email_corporativo_rollback.sql`| `20261228172000_usa_sistema_e_email_corporativo.sql`|
| `20261228130000_calendario_por_unidade_rollback.sql`         | `20261228130000_calendario_por_unidade.sql`        |
| `20261228175000_desligamento_repetido_avisa_rollback.sql`    | `20261228175000_desligamento_repetido_avisa.sql`   |
| `20261228180000_colaborador_de_teste_rollback.sql`           | `20261228180000_colaborador_de_teste.sql`          |

**A 20261228172000 vem antes da 20261228130000** mesmo tendo carimbo maior: a view que a 172000
restaura usa `local_do_colaborador`, que so existe enquanto a 130000 estiver aplicada.

Nenhum destes desfazer apaga tabela, coluna ou linha de negócio: `registros_excluidos`,
`cargos_substitutos`, `comissao_destinos`, `departamentos_de_para` e todas as colunas criadas por
estas migrations ficam, com o conteúdo que já foi gravado.
