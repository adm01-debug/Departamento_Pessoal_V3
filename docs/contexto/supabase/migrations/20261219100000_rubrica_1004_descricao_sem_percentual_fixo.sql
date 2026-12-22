-- Rubrica 1004: a descricao fixava "20%", mas o percentual do adicional
-- noturno passou a ser parametrizavel (CLT art. 73 fixa 20%; a CCT pode
-- elevar a 30%/40% e a folha passou a respeitar isso). Descricao sem
-- percentual evita documento/holerite/GFIP contradizendo o valor pago.
--
-- O catalogo canônico (20261209140000) usa ON CONFLICT DO NOTHING, entao
-- editar aquele arquivo nao mudaria nada em producao — por isso o UPDATE
-- vem em migration propria. Restrito ao registro global da 1004; rubricas
-- personalizadas por empresa (empresa_id IS NOT NULL) nao sao tocadas.
-- audit-migration-style: allow-data-update descricao de rubrica de catalogo, sem efeito em valores pagos

UPDATE public.rubricas_folha
   SET descricao = 'Adicional Noturno'
 WHERE codigo = '1004'
   AND empresa_id IS NULL
   AND descricao = 'Adicional Noturno 20%';
