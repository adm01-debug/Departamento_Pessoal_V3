-- QA-036 — nome de tag do evento eSocial nao pode ser forjado pelo conteudo do banco
--
-- `enviar-esocial` monta `<evt${tipo.replace('-', '')}>` com o valor cru de
-- public.esocial_eventos.tipo_evento, que e `text NOT NULL` sem CHECK
-- (canonical_schema.sql:13295). Qualquer texto com `<`, `>` ou `"` gravado nessa
-- coluna vira estrutura do XML transmitido ao eSocial.
--
-- O codigo (enviar-esocial/index.ts) ja descarta os caracteres invalidos antes de
-- montar a tag. Esta migration fecha a outra ponta: o banco so aceita o formato
-- do leiaute (S-NNNN). A constraint e NOT VALID de proposito — linha antiga que
-- nao siga o formato nao derruba a migration nem bloqueia escrita; ela e apontada
-- pela policy de leitura do sidecar para limpeza com o dono.
--
-- Fail-closed: se a constraint nao existir ao final, a migration aborta.

BEGIN;

ALTER TABLE public.esocial_eventos
  DROP CONSTRAINT IF EXISTS esocial_eventos_tipo_evento_formato;

ALTER TABLE public.esocial_eventos
  ADD CONSTRAINT esocial_eventos_tipo_evento_formato
  CHECK (tipo_evento ~ '^S-[0-9]{4}$') NOT VALID;

COMMENT ON CONSTRAINT esocial_eventos_tipo_evento_formato ON public.esocial_eventos IS
  'QA-036: tipo_evento vira nome de tag XML em enviar-esocial; so S-NNNN e aceito.';

DO $qa036$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.esocial_eventos'::regclass
       AND conname = 'esocial_eventos_tipo_evento_formato'
  ) THEN
    RAISE EXCEPTION 'QA-036: constraint esocial_eventos_tipo_evento_formato nao criada';
  END IF;
END;
$qa036$;

COMMIT;
