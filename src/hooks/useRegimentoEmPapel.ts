import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { chave, type RegistroEmPapel } from '@/components/sst/regimentoEmPapelTipos';

/** Registros em papel do documento vigente; de cada pessoa, o mais recente. */
export function useRegimentoEmPapel(empresaId?: string, documentoId?: string) {
  return useQuery({
    queryKey: chave(empresaId, documentoId),
    enabled: !!empresaId && !!documentoId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sst_regimento_papel')
        .select('colaborador_id, assinado_em, anexo, registrado_em, registrado_por')
        .eq('empresa_id', empresaId!)
        .eq('documento_id', documentoId!)
        .order('registrado_em', { ascending: true });
      if (error) throw error;
      const linhas = data ?? [];
      const contas = [...new Set(linhas.map((l) => l.registrado_por))];
      const nomes = new Map<string, string>();
      if (contas.length) {
        const pessoas = await supabase
          .from('colaboradores')
          .select('user_id, nome_completo')
          .eq('empresa_id', empresaId!)
          .in('user_id', contas);
        if (pessoas.error) throw pessoas.error;
        for (const p of pessoas.data ?? []) if (p.user_id && p.nome_completo) nomes.set(p.user_id, p.nome_completo);
      }
      return new Map<string, RegistroEmPapel>(
        linhas.map((l) => [
          l.colaborador_id,
          { ...l, quemRegistrou: nomes.get(l.registrado_por) ?? 'conta sem cadastro ligado' },
        ])
      );
    },
  });
}
