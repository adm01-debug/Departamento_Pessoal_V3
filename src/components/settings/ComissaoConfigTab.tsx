import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Save, ShieldCheck, UserPlus, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useEmpresas } from '@/hooks/useEmpresas';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/forms';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { safeErrorMessage } from '@/utils/safeError';

// DD-32 / RD:8 — o percentual de comissao e 4% e mora em parametros_sistema;
// o Champions le por comissao_percentual_vigente. RD:17 — quem ajusta e a
// Diretora Financeira, autorizada explicitamente (admin concede).
const PAPEIS = [
  { chave: 'comissao.percentual_padrao', papel: 'padrao', label: 'Percentual padrão' },
  { chave: 'comissao.percentual.closer', papel: 'closer', label: 'Closer' },
  { chave: 'comissao.percentual.sdr', papel: 'sdr', label: 'SDR' },
] as const;

type Historico = {
  id: string;
  papel: string;
  percentual_anterior: number | null;
  percentual_novo: number;
  usuario_email: string | null;
  alterado_em: string;
};

type Autorizado = { id: string; user_email: string | null; revogado_em: string | null };

const formatarPercentual = (valor: string) => {
  const n = Number(valor.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

export function ComissaoConfigTab() {
  const qc = useQueryClient();
  const { isAdmin } = useAuth();
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;
  // Edicoes do usuario sobre o que veio do servidor (estado derivado).
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [emailAutorizar, setEmailAutorizar] = useState('');

  const { data: params = [] } = useQuery({
    queryKey: ['parametros-comissao', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('parametros_sistema')
        .select('nome, valor')
        .eq('empresa_id', empresaId!)
        .in(
          'nome',
          PAPEIS.map((p) => p.chave)
        );
      if (error) throw error;
      return (data || []) as { nome: string; valor: string | null }[];
    },
    enabled: !!empresaId,
  });

  const { data: podeAjustar = false } = useQuery({
    queryKey: ['comissao-pode-ajustar', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('comissao_pode_ajustar', { _empresa_id: empresaId! });
      if (error) throw error;
      return data === true;
    },
    enabled: !!empresaId,
  });

  const { data: historico = [] } = useQuery({
    queryKey: ['comissao-historico', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('comissao_percentual_historico')
        .select('id, papel, percentual_anterior, percentual_novo, usuario_email, alterado_em')
        .eq('empresa_id', empresaId!)
        .order('alterado_em', { ascending: false })
        .limit(12);
      if (error) throw error;
      return (data || []) as Historico[];
    },
    enabled: !!empresaId && podeAjustar,
  });

  const { data: autorizados = [] } = useQuery({
    queryKey: ['comissao-autorizados', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('comissao_percentual_autorizados')
        .select('id, user_email, revogado_em')
        .eq('empresa_id', empresaId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as Autorizado[];
    },
    enabled: !!empresaId && podeAjustar,
  });

  const server = Object.fromEntries(params.map((p) => [p.nome, p.valor ?? '']));
  const valorDe = (chave: string) => draft[chave] ?? server[chave] ?? '4';

  const salvar = useMutation({
    mutationFn: async () => {
      if (!empresaId) throw new Error('Nenhuma empresa selecionada');
      const alteracoes = PAPEIS.map((p) => ({ ...p, valor: valorDe(p.chave) })).filter((p) => {
        const anterior = server[p.chave] ?? '';
        const n = formatarPercentual(p.valor);
        if (!Number.isFinite(n) || n < 0 || n > 100) {
          throw new Error(`Informe um percentual entre 0 e 100 para ${p.label}.`);
        }
        return String(n) !== String(formatarPercentual(anterior));
      });
      if (alteracoes.length === 0) throw new Error('Nenhum percentual foi alterado.');
      for (const alteracao of alteracoes) {
        const { error } = await supabase.rpc('salvar_comissao_percentual', {
          _empresa_id: empresaId,
          _papel: alteracao.papel,
          _percentual: formatarPercentual(alteracao.valor),
        });
        if (error) throw error;
      }
      return alteracoes.length;
    },
    onSuccess: (total) => {
      setDraft({});
      qc.invalidateQueries({ queryKey: ['parametros-comissao'] });
      qc.invalidateQueries({ queryKey: ['comissao-historico'] });
      toast.success(total === 1 ? 'Percentual de comissão salvo.' : 'Percentuais de comissão salvos.');
    },
    onError: (error: Error) => toast.error(safeErrorMessage(error, 'Erro ao salvar percentual de comissão.')),
  });

  const autorizar = useMutation({
    mutationFn: async ({ email: emailInformado, autorizarAgora }: { email?: string; autorizarAgora: boolean }) => {
      if (!empresaId) throw new Error('Nenhuma empresa selecionada');
      const email = (emailInformado ?? emailAutorizar).trim();
      if (!email) throw new Error('Informe o e-mail de quem pode ajustar a comissão.');
      const { error } = await supabase.rpc('autorizar_comissao_percentual', {
        _empresa_id: empresaId,
        _email: email,
        _autorizar: autorizarAgora,
      });
      if (error) throw error;
      return { email, autorizarAgora };
    },
    onSuccess: ({ email, autorizarAgora }) => {
      setEmailAutorizar('');
      qc.invalidateQueries({ queryKey: ['comissao-autorizados'] });
      toast.success(
        autorizarAgora ? `${email} pode ajustar o percentual de comissão.` : `Permissão de ${email} revogada.`
      );
    },
    onError: (error: Error) => toast.error(safeErrorMessage(error, 'Erro ao alterar a permissão de comissão.')),
  });

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="border shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] bg-gradient-to-r from-primary to-primary-glow" />
        <CardHeader>
          <CardTitle className="font-display">Percentual de Comissão</CardTitle>
          <CardDescription>
            Vale para o cálculo de comissão do Closer e do SDR. Só a Diretora Financeira ajusta este número.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pt-2">
          <div className="grid gap-4 md:grid-cols-3">
            {PAPEIS.map((papel) => (
              <FormField
                key={papel.chave}
                label={papel.label}
                type="number"
                step="0.01"
                min="0"
                max="100"
                disabled={!podeAjustar}
                value={valorDe(papel.chave)}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setDraft((d) => ({ ...d, [papel.chave]: e.target.value }))
                }
              />
            ))}
          </div>

          {podeAjustar ? (
            <Button
              onClick={() => salvar.mutate()}
              disabled={salvar.isPending || !empresaId}
<<<<<<< HEAD
              className="rounded-xl bg-gradient-to-r from-primary-glow to-primary hover:opacity-90 shadow-lg font-body px-8"
=======
              className="rounded-xl bg-gradient-to-r from-primary-glow to-primary hover:opacity-90 shadow-lg font-body px-8 h-9"
>>>>>>> origin/copilot/fix-design-e075-botoes-261226-2000
            >
              {salvar.isPending ? <Spinner size="sm" className="mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              Salvar percentuais
            </Button>
          ) : (
            <div className="flex items-start gap-2 rounded-2xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
              <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0" />
              <span>
                Os percentuais estão em modo leitura. Para ajustar, peça ao administrador para liberar seu acesso
                (Diretora Financeira).
              </span>
            </div>
          )}

          {podeAjustar && historico.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium font-body">Histórico de alterações</p>
              <p className="text-xs text-muted-foreground">
                Cada alteração é registrada e não pode ser editada nem apagada.
              </p>
              <div className="rounded-2xl border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Quando</TableHead>
                      <TableHead>Papel</TableHead>
                      <TableHead>De</TableHead>
                      <TableHead>Para</TableHead>
                      <TableHead>Quem</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {historico.map((linha) => (
                      <TableRow key={linha.id}>
                        <TableCell className="text-xs">{new Date(linha.alterado_em).toLocaleString('pt-BR')}</TableCell>
                        <TableCell className="text-xs">{linha.papel}</TableCell>
                        <TableCell className="text-xs">
                          {linha.percentual_anterior === null ? '—' : `${linha.percentual_anterior}%`}
                        </TableCell>
                        <TableCell className="text-xs font-medium">{linha.percentual_novo}%</TableCell>
                        <TableCell className="text-xs">{linha.usuario_email ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {isAdmin && (
            <div className="space-y-3 rounded-2xl border border-border bg-muted/30 p-4">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4" />
                <p className="text-sm font-medium font-body">Quem pode ajustar</p>
              </div>
              <p className="text-xs text-muted-foreground">
                Autorize pelo e-mail de login. A Diretora Financeira precisa estar nesta lista.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <FormField
                  label="E-mail"
                  type="email"
                  placeholder="financeiro@empresa.com.br"
                  value={emailAutorizar}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmailAutorizar(e.target.value)}
                  className="sm:w-80"
                />
                <Button
                  variant="outline"
                  className="rounded-xl sm:mt-7 h-10"
                  disabled={autorizar.isPending || !empresaId}
                  onClick={() => autorizar.mutate({ autorizarAgora: true })}
                >
                  {autorizar.isPending ? <Spinner size="sm" className="mr-2" /> : null}
                  Autorizar
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {autorizados.map((linha) => (
                  <Badge key={linha.id} variant={linha.revogado_em ? 'outline' : 'secondary'} className="gap-1">
                    {linha.user_email ?? 'sem e-mail'}
                    {linha.revogado_em ? (
                      <span className="opacity-60"> (revogado)</span>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Revogar ${linha.user_email ?? 'permissão'}`}
                        onClick={() => autorizar.mutate({ email: linha.user_email ?? '', autorizarAgora: false })}
                        disabled={autorizar.isPending}
                        className="ml-1 rounded p-0.5 hover:bg-destructive/10"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </Badge>
                ))}
                {autorizados.length === 0 && (
                  <p className="text-xs text-muted-foreground">Ninguém autorizado além do administrador.</p>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
