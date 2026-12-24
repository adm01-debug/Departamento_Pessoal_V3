import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Clock, Lock, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { lgpdService, type LgpdRegraRetencao } from '@/services/lgpdService';
import { safeErrorMessage } from '@/utils/safeError';
import { DIAS_MAXIMO, formatarPrazo, validarRegraRetencao, type RegraRetencaoValores } from './retencaoRegra';

/**
 * RETENÇÃO DE LOGS — a única tela sobre o que a limpeza do sistema apaga.
 *
 * As regras de `lgpd_retencao_logs` já valiam em produção sem nenhuma tela:
 * `run_lgpd_purge` as lê e a edge `limpeza` a dispara pelo botão do Morning
 * Briefing (src/components/dashboard/MorningBriefing.tsx:298). Ninguém
 * conseguia ver quais tabelas seriam apagadas, nem esticar um prazo exigido por
 * lei, nem desligar uma regra antes de clicar. Escrita é de admin pela policy
 * `Admins gerenciam retencao de logs`.
 */
export function RetencaoLogsPanel() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [emEdicao, setEmEdicao] = useState<LgpdRegraRetencao | null>(null);
  const [valores, setValores] = useState<RegraRetencaoValores | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const {
    data: regras,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['lgpd-retencao-regras'],
    queryFn: () => lgpdService.listarRegrasRetencao(),
    staleTime: 60_000,
    enabled: isAdmin,
  });

  const salvar = useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: RegraRetencaoValores }) =>
      lgpdService.atualizarRegraRetencao(id, dados),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lgpd-retencao-regras'] });
      toast.success('Regra de retenção salva.');
      fechar();
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao salvar a regra de retenção.')),
  });

  const abrir = (regra: LgpdRegraRetencao) => {
    setEmEdicao(regra);
    setValores({ dias: regra.dias, ativo: regra.ativo, observacao: regra.observacao ?? null });
    setErro(null);
  };

  const fechar = () => {
    setEmEdicao(null);
    setValores(null);
    setErro(null);
  };

  const enviar = () => {
    if (!emEdicao || !valores) return;
    const problema = validarRegraRetencao(valores);
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    salvar.mutate({ id: emEdicao.id, dados: valores });
  };

  const alternar = (regra: LgpdRegraRetencao, ativo: boolean) =>
    salvar.mutate({
      id: regra.id,
      dados: { dias: regra.dias, ativo, observacao: regra.observacao ?? null },
    });

  if (!isAdmin) {
    return (
      <Card className="rounded-2xl" data-testid="retencao-logs-sem-permissao">
        <CardContent className="flex items-start gap-3 p-6">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
          <p className="text-sm font-body text-muted-foreground">
            Só o administrador vê e altera os prazos de expurgo de log. Isto não é uma lista vazia: as regras existem e
            continuam valendo.
          </p>
        </CardContent>
      </Card>
    );
  }

  const ativas = (regras ?? []).filter((r) => r.ativo);

  return (
    <div className="space-y-4" data-testid="painel-retencao-logs">
      <Card className="rounded-2xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-heading flex items-center gap-2 font-heading">
            <Clock className="h-4 w-4" />
            Prazos de expurgo de log
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/5 p-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <p className="text-sm font-body text-muted-foreground" data-testid="aviso-retencao-logs">
              Cada regra ligada apaga em definitivo os registros mais antigos que o prazo, na próxima limpeza do
              sistema. Não há desfazer nem lixeira.
            </p>
          </div>

          {isLoading ? (
            <div className="flex justify-center p-8">
              <Spinner size="lg" />
            </div>
          ) : isError ? (
            <EstadoErroConsulta
              variante="compacto"
              titulo="Não foi possível carregar os prazos de retenção"
              descricao="Sem a lista, não é possível afirmar o que a limpeza do sistema apagaria."
              onTentarNovamente={() => refetch()}
              data-testid="erro-retencao-logs"
            />
          ) : (regras ?? []).length === 0 ? (
            <p className="p-6 text-center text-sm font-body text-muted-foreground" data-testid="retencao-logs-vazio">
              Nenhuma regra cadastrada — a limpeza do sistema não apaga log nenhum por prazo.
            </p>
          ) : (
            <>
              <p className="text-sm font-body text-muted-foreground" data-testid="resumo-retencao-logs">
                {ativas.length} de {(regras ?? []).length} regras ligadas.
              </p>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tabela</TableHead>
                      <TableHead>Apaga depois de</TableHead>
                      <TableHead>Pela data em</TableHead>
                      <TableHead>Observação</TableHead>
                      <TableHead className="text-center">Ligada</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(regras ?? []).map((regra) => (
                      <TableRow key={regra.id} data-testid={`regra-retencao-${regra.id}`}>
                        <TableCell className="font-mono text-xs">{regra.tabela}</TableCell>
                        <TableCell className="font-body">
                          <Badge variant="outline" className="font-body">
                            {formatarPrazo(regra.dias)}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{regra.coluna_data}</TableCell>
                        <TableCell className="max-w-[18rem] text-sm font-body text-muted-foreground">
                          {regra.observacao || '—'}
                        </TableCell>
                        <TableCell className="text-center">
                          <Switch
                            checked={regra.ativo}
                            disabled={salvar.isPending}
                            onCheckedChange={(v) => alternar(regra, v)}
                            aria-label={`Regra de ${regra.tabela} ligada`}
                            data-testid={`alternar-regra-${regra.id}`}
                          />
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => abrir(regra)}
                            aria-label={`Editar prazo de ${regra.tabela}`}
                            data-testid={`editar-regra-${regra.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!emEdicao} onOpenChange={(v) => !v && fechar()}>
        <DialogContent data-testid="dialog-regra-retencao">
          <DialogHeader>
            <DialogTitle>Prazo de {emEdicao?.tabela}</DialogTitle>
            <DialogDescription>
              Registros com {emEdicao?.coluna_data} mais antigo que o prazo são apagados na próxima limpeza do sistema.
            </DialogDescription>
          </DialogHeader>

          {valores && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="regra-dias">Prazo em dias</Label>
                <Input
                  id="regra-dias"
                  type="number"
                  min={1}
                  max={DIAS_MAXIMO}
                  value={valores.dias}
                  onChange={(e) => setValores({ ...valores, dias: Math.trunc(Number(e.target.value) || 0) })}
                />
                <p className="text-xs font-body text-muted-foreground" data-testid="previa-prazo-regra">
                  Apaga o que tiver mais de {formatarPrazo(valores.dias)}.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="regra-observacao">Observação</Label>
                <Textarea
                  id="regra-observacao"
                  rows={2}
                  maxLength={500}
                  value={valores.observacao ?? ''}
                  onChange={(e) =>
                    setValores({ ...valores, observacao: e.target.value.trim() === '' ? null : e.target.value })
                  }
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border p-3">
                <Label htmlFor="regra-ativo" className="font-body">
                  Regra ligada
                </Label>
                <Switch
                  id="regra-ativo"
                  checked={valores.ativo}
                  onCheckedChange={(v) => setValores({ ...valores, ativo: v })}
                />
              </div>

              {erro && (
                <p role="alert" className="text-sm text-destructive" data-testid="erro-regra-retencao">
                  {erro}
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={fechar} disabled={salvar.isPending}>
              Cancelar
            </Button>
            <Button onClick={enviar} disabled={salvar.isPending} data-testid="confirmar-regra-retencao">
              {salvar.isPending ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
