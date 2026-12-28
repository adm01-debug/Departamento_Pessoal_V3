-- Situacao "ausente": o que quem gere a equipe ve no lugar de ferias e de afastado.
-- So existe na leitura; a 20261229120000 impede que seja gravada no cadastro.
-- Fica em arquivo proprio porque o Postgres nao deixa usar um valor novo na transacao que o cria.
ALTER TYPE public.status_colaborador ADD VALUE IF NOT EXISTS 'ausente';
