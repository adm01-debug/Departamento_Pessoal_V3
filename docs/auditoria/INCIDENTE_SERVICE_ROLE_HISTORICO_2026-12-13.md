# Incidente: `service_role` válida no histórico de um repositório público

Data da medição: 2026-12-13. Escopo: etapa **059** de `docs/qa/05-PROGRESSO.md`
("Tirar do repositório a credencial versionada, fechar o `.gitignore` e varrer o histórico").

## O que foi medido

Varredura do histórico de `origin/main` com `gitleaks detect` (8.30.1, histórico completo,
27.027 commits, 104,7 MB):

```
leaks found: 4
```

| Arquivo                                                | Regra             | Commit                     | Natureza                                                                  |
| ------------------------------------------------------ | ----------------- | -------------------------- | ------------------------------------------------------------------------- |
| `.env` (linha 2)                                       | `jwt`             | `8c697704c8`               | **`service_role`, projeto `hncgwjbzdajfdztqgefe`, ainda válida**          |
| `src/integrations/supabase/client.ts` (linha 7)        | `jwt`             | `61ceb58301`               | mesma chave, mesmo projeto                                                |
| `supabase/functions/migrate-helper/index.ts` (linha 5) | `generic-api-key` | `33d93b44e8`, `7b0ae7b744` | `x-access-key` de 6 dígitos do endpoint, removido do repo em `2ce1870092` |

Verificação do alcance, feita com a própria chave (somente leitura, sem extrair PII):

```
GET https://hncgwjbzdajfdztqgefe.supabase.co/rest/v1/            -> HTTP 200
Accept: application/openapi+json                                  -> 495 tabelas/views expostas
colaboradores  -> 53 linhas
profiles       -> 3 linhas
folhas_pagamento / holerites -> 0 linhas
```

Claims decodificadas: `role=service_role`, `ref=hncgwjbzdajfdztqgefe`, `iat=1773664882`,
`exp=2089240882` — **a chave não expirou**.

`migrate-helper` em produção (`frjbfeamybqsejlvmqbl`): `POST` e `OPTIONS` devolvem **404** —
a function não está deployada; o `ACCESS_KEY` histórico não abre nada.

## Por que é incidente

- O repositório é **público** (`gh api repos/... --jq .visibility` → `public`).
- `service_role` ignora RLS por definição: com ela, as 495 tabelas do projeto legado ficam
  legíveis e graváveis.
- O projeto legado está **ativo** (responde 401 "No API key found" sem `apikey`, e 200 com ela)
  e guarda 53 colaboradores — PII de pessoas reais, escopo LGPD.
- A chave está no histórico desde 2026-05-17 e não foi rotacionada desde então.

## O que já está resolvido no código

- `.gitignore` fecha o vetor de entrada: `.env`, `.env.*` e `!.env.example` (bloco `QA-059`),
  com o motivo escrito ao lado. `git ls-tree -r origin/main | grep '\.env'` → só `.env.example`.
- `.gitleaks.toml` mantém todas as regras padrão e só abre exceção por caminho.
- `.gitleaksignore` tem 82 fingerprints de achados comprovadamente falsos.
- Workflow `gitleaks.yml` roda em `pull_request`, `push:main` e `workflow_dispatch`.

## O que NÃO está resolvido (e por quê)

O gate **depende da ação do dono**: desde o workflow atual, o job `Gitleaks` (`push:main`)
varre o histórico completo do checkout (`fetch-depth: 0`), então as 4 ocorrências acima
derrubam **todo** push da `main` até a rotação do JWT secret (ver "Atualização 2026-12-21").

A rotação não pôde ser feita nesta sessão: o PAT `sbp_` disponível nas credenciais responde
`GET https://api.supabase.com/v1/projects` com `200 []` — ele não enxerga o projeto
`hncgwjbzdajfdztqgefe`, que está em outra conta/organização. Sem acesso administrativo ao
projeto, não há como rotacionar o JWT secret, pausar nem apagar o projeto.

## Ação necessária (dono)

No dashboard do projeto `hncgwjbzdajfdztqgefe`: **rotacionar o JWT secret** (Settings → API →
JWT Settings → Generate new secret), o que invalida a `anon` e a `service_role` antigas de uma
vez. Se o projeto for obsoleto, pausá-lo resolve com menos risco e é reversível.

Rotacionar derruba qualquer integração que ainda use as chaves antigas daquele projeto. Antes de
decidir entre rotacionar e pausar, vale confirmar se algo fora deste repositório ainda aponta para
ele — dentro do repositório não há referência operacional: as menções ao `ref` são apenas
relatórios de auditoria antigos.

## Atualização 2026-12-21 — por que o Gitleaks fica vermelho em todo push da `main`

Diagnóstico do run `50867153626` (SARIF de 21 achados) reproduzido localmente com
`gitleaks 8.24.3`:

- **17 falsos positivos** (todos catalogados nesta PR no `.gitleaksignore`, fingerprints
  `commit:arquivo:regra:linha`, 82 linhas válidas no total):
  - 8 em `docs/contexto/**` (`context.json`, `grafo-graphify.json`, `banco.json`,
    `encrypt_dados_bancarios__fd4f656189f814cf.sql`), arquivos gerados pelo bot `contexto[bot]`
    e já fora da `main` — só aparecem porque o checkout do Actions traz refs ocultas
    `refs/heads/contexto`, `refs/arquivo/*`, etc.;
  - 6 JWTs `role=authenticated` (sessões de perfil de demonstração, `exp` 16–19/10/2026) em
    dumps `tmp-*` já removidos do repositório;
  - 3 em `supabase/functions/external-db-bridge/access.ts` e nas duas migrations de crypto do
    commit `fd7f3cce` (retrato de arquivo-fonte em outra linha: nome de RPC e argumento de
    `pgp_sym_encrypt`, não segredo).
- **4 achados reais** (`service_role` do projeto legado `hncgwjbzdajfdztqgefe` em `.env` e
  `src/integrations/supabase/client.ts`; 2 `ACCESS_KEY` do `migrate-helper` já removido):
  continuam **fora** do `.gitleaksignore` de propósito. O projeto legado **ainda responde
  HTTP 200** com a chave do histórico (verificado em 2026-12-21) e ela só expira em 2036.

Consequência: o job `Gitleaks` continua vermelho na `main` por **4 achados legítimos**, não
mais por ruído. Para o job ficar verde, na ordem:

1. Dono: rotacionar o JWT secret do projeto `hncgwjbzdajfdztqgefe` (ou pausá-lo/apagá-lo).
2. Depois de rotacionado, os 4 fingerprints viram histórico revogado e podem entrar no
   `.gitleaksignore` (ou, se preferível, `gitleaks.yml` passa a varrer só o intervalo do push,
   mantendo o histórico antigo fora do gate).

Até o passo 1, qualquer supressão dos 4 seria silenciar segredo ativo — não é feito por agente.
