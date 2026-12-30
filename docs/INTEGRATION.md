# 🔗 INTEGRATION.md - Guia de Integrações

## Integrações Disponíveis

### Bitrix24 (descontinuado — RB-206)

- A sincronizacao com o Bitrix24 foi desligada. Colaboradores, cargos e departamentos agora sao cadastrados no proprio DP (`/colaboradores`, `/cargos`, `/departamentos`) ou importados em massa (`/importacao`).
- A rota `sincronizar-bitrix` responde `410 INTEGRACAO_DESCONTINUADA`; as tabelas `bitrix24_config` e `bitrix24_sync_logs` permanecem no banco apenas como historico.
- Implementacao original preservada em `supabase/functions/sincronizar-bitrix/_legado/implementacao-2025.ts.txt`.

### eSocial

- Eventos S-1000 a S-2299
- Certificado A1
- Ambiente de homologação

### Contabilidade

- Exportação SPED
- Integração ERP
- Lançamentos automáticos

### Bancos

- Arquivo CNAB 240
- PIX corporativo
- Conciliação automática
