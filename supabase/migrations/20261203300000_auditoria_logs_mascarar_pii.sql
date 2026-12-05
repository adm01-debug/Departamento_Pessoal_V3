-- QA-046 (TR-24): mascarar PII na trilha que realmente recebe a linha do colaborador.
--
-- `process_audit_log()` grava `to_jsonb(OLD)`/`to_jsonb(NEW)` em
-- `public.auditoria_logs` nos tres ramos (INSERT/UPDATE/DELETE) e e chamado
-- pelos dois gatilhos de `public.colaboradores` (`tr_audit_colaboradores` e
-- `trg_audit_colaboradores`). A funcao de mascara existia, mas o gatilho
-- `trg_audit_log_mask_sensitive` foi criado em `public.audit_log` -- outra
-- tabela. Resultado: CPF, RG, PIS, CTPS, salario, conta e agencia do
-- colaborador iam em texto puro para `auditoria_logs`.
--
-- Este arquivo (1) amplia a lista de chaves da mascara usando os nomes reais
-- das colunas de `public.colaboradores` e (2) cria o gatilho equivalente em
-- `auditoria_logs`. A mascara continua preservando a CHAVE e trocando so o
-- valor, para a trilha seguir util na investigacao. O gatilho de `audit_log`
-- nao e tocado: ele esta correto para a tabela dele.

-- (1) Lista ampliada. `cpf_hash` e `cpf_last4` NAO entram: sao os campos
-- pseudonimizados usados para localizar a linha, mascarar quebraria a busca.
-- `cpf` sozinho ja mascara o valor integral; `nome_*` fica de fora de
-- proposito (redigir tudo inutiliza a trilha) -- o que identifica a pessoa
-- aqui e o documento, nao o nome.
CREATE OR REPLACE FUNCTION public.mask_sensitive_audit_data()
RETURNS TRIGGER AS $$
DECLARE
  sensitive_keys TEXT[] := ARRAY[
    'cpf', 'pis', 'pis_pasep', 'numero_ctps', 'rg',
    'ctps_numero', 'ctps_serie',
    'salario_base', 'tipo_salario', 'tipo_salario_descricao',
    'conta', 'agencia', 'banco_codigo', 'banco_nome', 'tipo_conta',
    'pix_chave', 'pix_tipo',
    'conjuge_cpf',
    'data_nascimento', 'conjuge_data_nascimento', 'nome_mae', 'nome_pai'
  ];
  k TEXT;
BEGIN
  IF NEW.dados_anteriores IS NOT NULL THEN
    FOREACH k IN ARRAY sensitive_keys LOOP
      IF NEW.dados_anteriores ? k THEN
        NEW.dados_anteriores = jsonb_set(
          NEW.dados_anteriores,
          ARRAY[k],
          to_jsonb('***MASKED***'::TEXT)
        );
      END IF;
    END LOOP;
  END IF;

  IF NEW.dados_novos IS NOT NULL THEN
    FOREACH k IN ARRAY sensitive_keys LOOP
      IF NEW.dados_novos ? k THEN
        NEW.dados_novos = jsonb_set(
          NEW.dados_novos,
          ARRAY[k],
          to_jsonb('***MASKED***'::TEXT)
        );
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- (2) O gatilho que faltava. `auditoria_logs` usa as mesmas colunas JSON de
-- `audit_log` (`dados_anteriores`/`dados_novos`), entao a mesma funcao serve.
DROP TRIGGER IF EXISTS trg_auditoria_logs_mask_sensitive ON public.auditoria_logs;
CREATE TRIGGER trg_auditoria_logs_mask_sensitive
  BEFORE INSERT ON public.auditoria_logs
  FOR EACH ROW EXECUTE FUNCTION public.mask_sensitive_audit_data();

-- (3) O gatilho de `audit_log` veio da 20260719160000, que o banco canonico
-- nao tem (so a 01_baseline e as 1146 versoes registradas; aquela versao nao
-- esta entre elas). Sem ele, o sidecar de verificacao abortava o lote. Como a
-- funcao ja esta garantida logo acima (CREATE OR REPLACE com a lista completa
-- de chaves), recriar o gatilho aqui e seguro e idempotente.
DROP TRIGGER IF EXISTS trg_audit_log_mask_sensitive ON public.audit_log;
CREATE TRIGGER trg_audit_log_mask_sensitive
  BEFORE INSERT ON public.audit_log
  FOR EACH ROW EXECUTE FUNCTION public.mask_sensitive_audit_data();
