<<<<<<< HEAD
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { DatePicker } from '@/components/ui/date-picker';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { SyncErrorState } from '@/components/ui/sync-error-state';
import { FormField } from '@/components/forms';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { safeErrorMessage } from '@/utils/safeError';
import { todayLocalISO } from '@/utils/dateLocal';
import { useComissaoPorColaborador } from './useComissaoPorColaborador';
import { chaveComissao, formatarData, formatarTaxa, type ComissaoRegra } from './tipos';

export function ComissaoRegrasCard({ empresaId, podeAjustar }: { empresaId?: string; podeAjustar: boolean }) {
  const qc = useQueryClient();
  const [escopo, setEscopo] = useState<'cargo' | 'colaborador'>('cargo');
  const [alvo, setAlvo] = useState('');
  const [percentual, setPercentual] = useState('');
  const [inicio, setInicio] = useState(todayLocalISO());
  const [motivo, setMotivo] = useState('');

  const cargos = useQuery({
    queryKey: ['comissao-cargos', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase
        // Quem é autorizado a ajustar pode não ser do RH: a lista vem sem o salário do cargo.
        .from('cargos_publicos')
        .select('id, nome')
        .eq('empresa_id', empresaId!)
        .eq('ativo', true)
        .order('nome');
      if (error) throw error;
      return (data || []) as { id: string; nome: string }[];
    },
    enabled: !!empresaId,
  });
  const pessoas = useComissaoPorColaborador(empresaId);
  const regras = useQuery({
    queryKey: chaveComissao('regras', empresaId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('comissao_regras_listar', { _empresa_id: empresaId! });
      if (error) throw error;
      return (data || []) as unknown as ComissaoRegra[];
    },
    enabled: !!empresaId,
  });

  const opcoes =
    escopo === 'cargo'
      ? (cargos.data ?? []).map((c) => ({ id: c.id, nome: c.nome }))
      : (pessoas.data ?? []).map((p) => ({ id: p.colaborador_id, nome: p.nome }));
  const erroOpcoes = escopo === 'cargo' ? cargos.error : pessoas.error;

  const recarregar = () => qc.invalidateQueries({ queryKey: ['parametros-comissao'] });

  const salvar = useMutation({
    mutationFn: async () => {
      if (!empresaId) throw new Error('Nenhuma empresa selecionada');
      const taxa = Number(percentual.replace(',', '.'));
      if (!alvo) throw new Error(escopo === 'cargo' ? 'Escolha o cargo.' : 'Escolha a pessoa.');
      if (!percentual.trim() || !Number.isFinite(taxa) || taxa < 0 || taxa > 100) {
        throw new Error('Informe um percentual entre 0 e 100.');
      }
      if (!inicio) throw new Error('Informe o início da vigência.');
      if (inicio.slice(0, 7) < todayLocalISO().slice(0, 7)) {
        throw new Error('A regra não pode começar antes do primeiro dia deste mês.');
      }
      const { error } = await supabase.rpc('salvar_comissao_regra', {
        _empresa_id: empresaId,
        _escopo: escopo,
        _alvo_id: alvo,
        _percentual: taxa,
        _inicio: inicio,
        _motivo: motivo.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setAlvo('');
      setPercentual('');
      setMotivo('');
      void recarregar();
      toast.success('Regra de comissão salva.');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, e.message || 'Erro ao salvar a regra.')),
  });

  const finalizar = useMutation({
    mutationFn: async ({ id, acao }: { id: string; acao: 'encerrar' | 'cancelar' }) => {
      const { error } =
        acao === 'encerrar'
          ? await supabase.rpc('encerrar_comissao_regra', { _regra_id: id, _fim: todayLocalISO() })
          : await supabase.rpc('arquivar_comissao_regra', { _regra_id: id });
      if (error) throw error;
      return acao;
    },
    onSuccess: (acao) => {
      void recarregar();
      toast.success(acao === 'encerrar' ? 'Regra encerrada.' : 'Regra cancelada.');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, e.message || 'Erro ao alterar a regra.')),
  });

  const hoje = todayLocalISO();

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle className="font-display">Exceções por cargo e por pessoa</CardTitle>
        <CardDescription>
          Uma regra nova encerra a anterior na véspera. Nada é apagado: regras são encerradas ou canceladas.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {podeAjustar && (
          <form
            className="grid gap-4 md:grid-cols-5 md:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              salvar.mutate();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="comissao-escopo">Regra</Label>
              <Select
                value={escopo}
                onValueChange={(v) => {
                  setEscopo(v as 'cargo' | 'colaborador');
                  setAlvo('');
                }}
              >
                <SelectTrigger id="comissao-escopo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cargo">Por cargo</SelectItem>
                  <SelectItem value="colaborador">Por pessoa</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="comissao-alvo">{escopo === 'cargo' ? 'Cargo' : 'Pessoa'}</Label>
              <Select value={alvo} onValueChange={setAlvo}>
                <SelectTrigger id="comissao-alvo">
                  <SelectValue placeholder="Escolha" />
                </SelectTrigger>
                <SelectContent>
                  {opcoes.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <FormField
              label="Comissão (%)"
              inputMode="decimal"
              value={percentual}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPercentual(e.target.value)}
            />
            <div className="space-y-2">
              <Label htmlFor="comissao-inicio">Vale a partir de</Label>
              <DatePicker id="comissao-inicio" value={inicio} onChange={setInicio} />
              <p className="text-xs text-muted-foreground">A partir do primeiro dia deste mês.</p>
            </div>
            <FormField
              label="Motivo (opcional)"
              maxLength={500}
              value={motivo}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMotivo(e.target.value)}
            />
            <Button type="submit" disabled={salvar.isPending || !empresaId} className="md:col-span-5 md:w-fit">
              {salvar.isPending && <Spinner size="sm" className="mr-2" />}
              Salvar regra
            </Button>
          </form>
        )}
        {podeAjustar && erroOpcoes && (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar a lista de {escopo === 'cargo' ? 'cargos' : 'pessoas'}.
          </p>
        )}

        {regras.isLoading ? (
          <Spinner />
        ) : regras.error ? (
          <SyncErrorState error={regras.error} onRetry={() => void regras.refetch()} entityName="as regras" />
        ) : (regras.data ?? []).length === 0 ? (
          <EmptyState title="Nenhuma exceção" description="Todos seguem o percentual padrão." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cargo ou pessoa</TableHead>
                <TableHead>Comissão</TableHead>
                <TableHead>Vigência</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead>Registro</TableHead>
                {podeAjustar && <TableHead>Ação</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {(regras.data ?? []).map((r) => {
                const cancelavel = r.situacao !== 'cancelada' && r.vigencia_inicio >= hoje;
                const encerravel = r.situacao === 'vigente' && !r.vigencia_fim && !cancelavel;
                const nome = r.alvo_nome ?? '—';
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      {nome}
                      <span className="block text-xs text-muted-foreground">
                        {r.escopo === 'cargo' ? 'Cargo' : 'Pessoa'}
                        {r.motivo ? ` · ${r.motivo}` : ''}
                      </span>
                    </TableCell>
                    <TableCell className="font-medium">{formatarTaxa(r.percentual)}</TableCell>
                    <TableCell className="text-xs">
                      {formatarData(r.vigencia_inicio)} até{' '}
                      {r.vigencia_fim ? formatarData(r.vigencia_fim) : 'em aberto'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={r.situacao === 'vigente' ? 'default' : 'outline'}>{r.situacao}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {r.criado_por_email ?? '—'}
                      {r.encerrado_por_email ? ` · encerrada por ${r.encerrado_por_email}` : ''}
                      {r.arquivado_por_email ? ` · cancelada por ${r.arquivado_por_email}` : ''}
                    </TableCell>
                    {podeAjustar && (
                      <TableCell>
                        {(cancelavel || encerravel) && (
                          <ConfirmDialog
                            reversivel
                            titulo={`${cancelavel ? 'Cancelar' : 'Encerrar'} a regra de ${nome}?`}
                            descricao={
                              cancelavel
                                ? 'A regra fica no histórico como cancelada e a anterior volta a valer.'
                                : 'A regra vale até hoje e continua no histórico.'
                            }
                            textoConfirmar={cancelavel ? 'Cancelar regra' : 'Encerrar regra'}
                            textoCancelar="Voltar"
                            pendente={finalizar.isPending}
                            onConfirm={() => finalizar.mutate({ id: r.id, acao: cancelavel ? 'cancelar' : 'encerrar' })}
                            trigger={
                              <Button variant="outline" size="sm">
                                {cancelavel ? 'Cancelar' : 'Encerrar'}
                              </Button>
                            }
                          />
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
||||||| parent of 3a03288376 (feat(comissao): percentual por cargo e por pessoa, com vigencia e tela propria)
=======
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { DatePicker } from '@/components/ui/date-picker';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { SyncErrorState } from '@/components/ui/sync-error-state';
import { FormField } from '@/components/forms';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { safeErrorMessage } from '@/utils/safeError';
import { todayLocalISO } from '@/utils/dateLocal';
import { useComissaoPorColaborador } from './useComissaoPorColaborador';
import { chaveComissao, formatarData, formatarTaxa, type ComissaoRegra } from './tipos';

export function ComissaoRegrasCard({ empresaId }: { empresaId?: string }) {
  const qc = useQueryClient();
  const [escopo, setEscopo] = useState<'cargo' | 'colaborador'>('cargo');
  const [alvo, setAlvo] = useState('');
  const [percentual, setPercentual] = useState('');
  const [inicio, setInicio] = useState(todayLocalISO());
  const [motivo, setMotivo] = useState('');

  const cargos = useQuery({
    queryKey: ['comissao-cargos', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cargos')
        .select('id, nome')
        .eq('empresa_id', empresaId!)
        .order('nome');
      if (error) throw error;
      return (data || []) as { id: string; nome: string }[];
    },
    enabled: !!empresaId,
  });
  const pessoas = useComissaoPorColaborador(empresaId);
  const regras = useQuery({
    queryKey: chaveComissao('regras', empresaId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('comissao_regras_listar', { _empresa_id: empresaId! });
      if (error) throw error;
      return (data || []) as unknown as ComissaoRegra[];
    },
    enabled: !!empresaId,
  });

  const opcoes =
    escopo === 'cargo'
      ? (cargos.data ?? []).map((c) => ({ id: c.id, nome: c.nome }))
      : (pessoas.data ?? []).map((p) => ({ id: p.colaborador_id, nome: p.nome }));
  const erroOpcoes = escopo === 'cargo' ? cargos.error : pessoas.error;

  const recarregar = () => qc.invalidateQueries({ queryKey: ['parametros-comissao'] });

  const salvar = useMutation({
    mutationFn: async () => {
      if (!empresaId) throw new Error('Nenhuma empresa selecionada');
      const taxa = Number(percentual.replace(',', '.'));
      if (!alvo) throw new Error(escopo === 'cargo' ? 'Escolha o cargo.' : 'Escolha a pessoa.');
      if (!percentual.trim() || !Number.isFinite(taxa) || taxa < 0 || taxa > 100) {
        throw new Error('Informe um percentual entre 0 e 100.');
      }
      if (!inicio) throw new Error('Informe o início da vigência.');
      const { error } = await supabase.rpc('salvar_comissao_regra', {
        _empresa_id: empresaId,
        _escopo: escopo,
        _alvo_id: alvo,
        _percentual: taxa,
        _inicio: inicio,
        _motivo: motivo.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setAlvo('');
      setPercentual('');
      setMotivo('');
      void recarregar();
      toast.success('Regra de comissão salva.');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, e.message || 'Erro ao salvar a regra.')),
  });

  const finalizar = useMutation({
    mutationFn: async ({ id, acao }: { id: string; acao: 'encerrar' | 'cancelar' }) => {
      const { error } =
        acao === 'encerrar'
          ? await supabase.rpc('encerrar_comissao_regra', { _regra_id: id, _fim: todayLocalISO() })
          : await supabase.rpc('arquivar_comissao_regra', { _regra_id: id });
      if (error) throw error;
      return acao;
    },
    onSuccess: (acao) => {
      void recarregar();
      toast.success(acao === 'encerrar' ? 'Regra encerrada.' : 'Regra cancelada.');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, e.message || 'Erro ao alterar a regra.')),
  });

  const hoje = todayLocalISO();

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle className="font-display">Exceções por cargo e por pessoa</CardTitle>
        <CardDescription>
          Uma regra nova encerra a anterior na véspera. Nada é apagado: regras são encerradas ou canceladas.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <form
          className="grid gap-4 md:grid-cols-5 md:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            salvar.mutate();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="comissao-escopo">Regra</Label>
            <Select
              value={escopo}
              onValueChange={(v) => {
                setEscopo(v as 'cargo' | 'colaborador');
                setAlvo('');
              }}
            >
              <SelectTrigger id="comissao-escopo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cargo">Por cargo</SelectItem>
                <SelectItem value="colaborador">Por pessoa</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="comissao-alvo">{escopo === 'cargo' ? 'Cargo' : 'Pessoa'}</Label>
            <Select value={alvo} onValueChange={setAlvo}>
              <SelectTrigger id="comissao-alvo">
                <SelectValue placeholder="Escolha" />
              </SelectTrigger>
              <SelectContent>
                {opcoes.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <FormField
            label="Comissão (%)"
            inputMode="decimal"
            value={percentual}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPercentual(e.target.value)}
          />
          <div className="space-y-2">
            <Label htmlFor="comissao-inicio">Vale a partir de</Label>
            <DatePicker id="comissao-inicio" value={inicio} onChange={setInicio} />
          </div>
          <FormField
            label="Motivo (opcional)"
            maxLength={500}
            value={motivo}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMotivo(e.target.value)}
          />
          <Button type="submit" disabled={salvar.isPending || !empresaId} className="md:col-span-5 md:w-fit">
            {salvar.isPending && <Spinner size="sm" className="mr-2" />}
            Salvar regra
          </Button>
        </form>
        {erroOpcoes && (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar a lista de {escopo === 'cargo' ? 'cargos' : 'pessoas'}.
          </p>
        )}

        {regras.isLoading ? (
          <Spinner />
        ) : regras.error ? (
          <SyncErrorState error={regras.error} onRetry={() => void regras.refetch()} entityName="as regras" />
        ) : (regras.data ?? []).length === 0 ? (
          <EmptyState title="Nenhuma exceção" description="Todos seguem o percentual padrão." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cargo ou pessoa</TableHead>
                <TableHead>Comissão</TableHead>
                <TableHead>Vigência</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead>Registro</TableHead>
                <TableHead>Ação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(regras.data ?? []).map((r) => {
                const cancelavel = r.situacao !== 'cancelada' && r.vigencia_inicio >= hoje;
                const encerravel = r.situacao === 'vigente' && !r.vigencia_fim && !cancelavel;
                const nome = r.alvo_nome ?? '—';
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      {nome}
                      <span className="block text-xs text-muted-foreground">
                        {r.escopo === 'cargo' ? 'Cargo' : 'Pessoa'}
                        {r.motivo ? ` · ${r.motivo}` : ''}
                      </span>
                    </TableCell>
                    <TableCell className="font-medium">{formatarTaxa(r.percentual)}</TableCell>
                    <TableCell className="text-xs">
                      {formatarData(r.vigencia_inicio)} até{' '}
                      {r.vigencia_fim ? formatarData(r.vigencia_fim) : 'em aberto'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={r.situacao === 'vigente' ? 'default' : 'outline'}>{r.situacao}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {r.criado_por_email ?? '—'}
                      {r.encerrado_por_email ? ` · encerrada por ${r.encerrado_por_email}` : ''}
                      {r.arquivado_por_email ? ` · cancelada por ${r.arquivado_por_email}` : ''}
                    </TableCell>
                    <TableCell>
                      {(cancelavel || encerravel) && (
                        <ConfirmDialog
                          reversivel
                          titulo={`${cancelavel ? 'Cancelar' : 'Encerrar'} a regra de ${nome}?`}
                          descricao={
                            cancelavel
                              ? 'A regra fica no histórico como cancelada e a anterior volta a valer.'
                              : 'A regra vale até hoje e continua no histórico.'
                          }
                          textoConfirmar={cancelavel ? 'Cancelar regra' : 'Encerrar regra'}
                          textoCancelar="Voltar"
                          pendente={finalizar.isPending}
                          onConfirm={() => finalizar.mutate({ id: r.id, acao: cancelavel ? 'cancelar' : 'encerrar' })}
                          trigger={
                            <Button variant="outline" size="sm">
                              {cancelavel ? 'Cancelar' : 'Encerrar'}
                            </Button>
                          }
                        />
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
>>>>>>> 3a03288376 (feat(comissao): percentual por cargo e por pessoa, com vigencia e tela propria)
