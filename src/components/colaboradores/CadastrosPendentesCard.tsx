import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const O_QUE_FALTA: Record<string, string> = {
  cpf: 'CPF',
  nome_mae: 'nome da mãe',
  data_admissao: 'data de admissão',
  tipo_contrato: 'vínculo',
  salario_base: 'salário',
  cargo: 'cargo da lista',
  departamento: 'departamento',
  unidade: 'unidade',
  jornada_id: 'jornada',
  pis_pasep: 'PIS',
  data_nascimento: 'data de nascimento',
  data_desligamento: 'data de desligamento',
  empregador_id: 'CNPJ de registro',
  cidade_do_departamento: 'cidade do departamento (em branco ou sem feriado cadastrado)',
  usa_sistema: 'se usa sistema',
  email_corporativo: 'e-mail corporativo',
  email_corporativo_repetido: 'e-mail corporativo igual ao de outra pessoa',
  tipo_contrato_do_cargo: 'vínculo diferente do previsto para o cargo',
};

/** O aviso semanal do RH traz só números: aqui está quem é e o que falta. */
export function CadastrosPendentesCard({ empresaId }: { empresaId: string }) {
  const [aberto, setAberto] = useState(false);
  const pendentes = useQuery({
    queryKey: ['cadastros-pendentes', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('vw_colaboradores_situacao_cadastro')
        .select('colaborador_id, nome_completo, status, falta_para_ativar, falta_completar')
        .eq('empresa_id', empresaId)
        .order('nome_completo');
      if (error) throw error;
      return (data ?? [])
        .filter((p) => p.status !== 'desligado')
        .map((p) => ({ ...p, falta: [...(p.falta_para_ativar ?? []), ...(p.falta_completar ?? [])] }))
        .filter((p) => p.falta.length > 0);
    },
  });

  if (pendentes.isError)
    return (
      <p role="alert" className="mb-6 text-sm text-destructive">
        Não foi possível verificar os cadastros incompletos.
      </p>
    );
  if (!pendentes.data?.length) return null;
  const total = pendentes.data.length;

  return (
    <Card className="mb-6 rounded-2xl border-warning/40">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-medium">
            <ClipboardList className="h-4 w-4 text-warning" />
            {total === 1 ? '1 cadastro para completar' : `${total} cadastros para completar`}
          </p>
          <Button variant="outline" size="sm" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
            {aberto ? 'Fechar' : 'Ver quem'}
          </Button>
        </div>
        {aberto && (
          <ul className="max-h-72 divide-y divide-border overflow-y-auto">
            {pendentes.data.map((p) => (
              <li key={p.colaborador_id} className="py-2 text-sm">
                <Link to={`/colaboradores/editar/${p.colaborador_id}`} className="font-medium hover:underline">
                  {p.nome_completo}
                </Link>
                <span className="block text-xs text-muted-foreground">
                  Falta ver: {p.falta.map((f) => O_QUE_FALTA[f] ?? f).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
