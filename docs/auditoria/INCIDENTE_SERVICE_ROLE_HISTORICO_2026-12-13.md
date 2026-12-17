# Incidente: `service_role` válida no histórico de um repositório público

Data da medição: 2026-12-13. Escopo: etapa **059** de `docs/qa/05-PROGRESSO.md`
("Tirar do repositório a credencial versionada, fechar o `.gitignore` e varrer o histórico").

## O que foi medido

Varredura do histórico de `origin/main` com `gitleaks detect` (8.30.1, histórico completo,
27.027 commits, 104,7 MB):

```
leaks found: 4
```

| Arquivo | Regra | Commit | Natureza |
| --- | --- | --- | --- |
| `.env` (linha 2) | `jwt` | `8c697704c8` | **`service_role`, projeto `hncgwjbzdajfdztqgefe`, ainda válida** |
| `src/integrations/supabase/client.ts` (linha 7) | `jwt` | `61ceb58301` | mesma chave, mesmo projeto |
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
- `.gitleaksignore` tem 63 fingerprints de achados comprovadamente falsos.
- Workflow `gitleaks.yml` roda em `pull_request`, `push:main` e `workflow_dispatch`.

## O que NÃO está resolvido (e por quê)

O gate **não** cobre o histórico: `gitleaks-action` v3 varre o intervalo de commits do evento,
não o repositório inteiro. Por isso as 4 ocorrências acima nunca apareceram como falha de CI.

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