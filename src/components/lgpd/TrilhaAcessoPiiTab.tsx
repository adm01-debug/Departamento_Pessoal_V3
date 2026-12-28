import { useId, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Download, Eye, FileDown, Fingerprint, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { useEmpresas } from '@/hooks/useEmpresas';
import { safeErrorMessage } from '@/utils/safeError';
import {
  acaoEhSaidaDeDados,
  listarAcessosPii,
  listarAlertasPii,
  listarOperadores,
  listarSuspeitosPii,
  trilhaParaCsv,
  DIAS_ALERTAS_PII,
  LIMITE_TRILHA,
  ROTULO_ACAO,
  type FiltroTrilhaPii,
} from '@/services/lgpd/trilhaAcessoPiiService';

/** Valor do `Select` para "sem filtro" — string vazia some no Radix. */
const TODOS = '__todos__';

const ACOES = ['select', 'export', 'print', 'download'] as const;

function dataHoraBr(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR');
}

/** `YYYY-MM-DD` de hoje menos `dias`, no fuso local. */
function diaIso(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function baixarCsv(conteudo: string, nome: string) {
  const blob = new Blob(['\ufeff', conteudo], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * TRILHA DE ACESSO A PII (LGPD art. 37).
 *
 * `record_pii_access` já gravava cada leitura/exportação de dado pessoal em
 * `pii_access_logs` (5.1 mil eventos no canônico) e a view
 * `v_pii_access_suspeitos` já marcava janelas de exfiltração (>200 leituras/h
 * ou >50 exports/h), mas nada disso tinha tela: a evidência existia e não era
 * consultável. Esta aba lê a trilha, filtra por período/ação/tabela/operador,
 * destaca as janelas suspeitas e exporta o CSV que se anexa a uma resposta à
 * ANPD ou a um titular.
 */
export function TrilhaAcessoPiiTab() {
  const idAcao = useId();
  const idTabelaFiltro = useId();
  const idOperador = useId();
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;

  const [filtro, setFiltro] = useState<FiltroTrilhaPii>({ de: diaIso(30), ate: diaIso(0) });

  const eventos = useQuery({
    queryKey: ['pii-access-logs', empresaId, filtro],
    enabled: !!empresaId,
    queryFn: () => listarAcessosPii(empresaId as string, filtro),
  });
  const suspeitos = useQuery({
    queryKey: ['pii-access-suspeitos', empresaId],
    enabled: !!empresaId,
    queryFn: () => listarSuspeitosPii(empresaId as string),
  });
  // A view só enxerga a janela viva; o cron `pii-access-anomaly-daily` persiste
  // o histórico em `pii_access_alerts`, que sem esta consulta ninguém lê.
  const alertas = useQuery({
    queryKey: ['pii-access-alertas', empresaId],
    enabled: !!empresaId,
    queryFn: () => listarAlertasPii(empresaId as string),
  });
  // Falha aqui não é falha da trilha: sem a RPC de admin a tela mostra o id
  // curto do operador em vez de esconder os eventos.
  const operadores = useQuery({
    queryKey: ['pii-access-operadores'],
    enabled: !!empresaId,
    retry: false,
    queryFn: listarOperadores,
  });

  const nomePorUsuario = useMemo(
    () => new Map((operadores.data ?? []).map((o) => [o.userId, o.nome])),
    [operadores.data]
  );
  const nomeOperador = (userId: string) => nomePorUsuario.get(userId) ?? `${userId.slice(0, 8)}…`;

  // O alerta persistido repete a janela que a view ainda mostra como viva: sem
  // esta exclusão o mesmo evento apareceria duas vezes na tela.
  const alertasHistoricos = useMemo(() => {
    const vivos = new Set(
      (suspeitos.data ?? []).map((s) => `${s.user_id ?? ''}|${s.tabela ?? ''}|${s.acao ?? ''}|${s.janela ?? ''}`)
    );
    return (alertas.data ?? []).filter((a) => !vivos.has(`${a.user_id}|${a.tabela}|${a.acao}|${a.janela}`));
  }, [alertas.data, suspeitos.data]);

  const tabelasVistas = useMemo(
    () => Array.from(new Set((eventos.data ?? []).map((e) => e.tabela))).sort(),
    [eventos.data]
  );

  const totalRegistros = (eventos.data ?? []).reduce((s, e) => s + e.registro_count, 0);
  const saidas = (eventos.data ?? []).filter((e) => acaoEhSaidaDeDados(e.acao)).length;

  if (!empresaId) {
    return <p className="text-sm text-muted-foreground">Selecione uma empresa.</p>;
  }

  const exportar = () => {
    const linhas = eventos.data ?? [];
    if (linhas.length === 0) {
      toast.error('Nada para exportar neste filtro.');
      return;
    }
    try {
      baixarCsv(
        trilhaParaCsv(linhas, nomePorUsuario),
        `trilha-acesso-pii-${filtro.de ?? 'inicio'}-a-${filtro.ate ?? 'hoje'}.csv`
      );
    } catch (e) {
      toast.error(safeErrorMessage(e, 'Não foi possível gerar o CSV.'));
    }
  };

  return (
    <div className="space-y-4">
      {suspeitos.isError ? (
        <EstadoErroConsulta
          variante="compacto"
          titulo="Não foi possível verificar janelas suspeitas"
          descricao="O alerta de exfiltração não respondeu; a ausência de alerta abaixo não significa que não houve."
          onTentarNovamente={() => void suspeitos.refetch()}
          data-testid="erro-suspeitos-pii"
        />
      ) : (suspeitos.data ?? []).length > 0 ? (
        <Card className="rounded-2xl border-2 border-dashed border-[hsl(var(--destructive-vivid)/0.4)]">
          <CardHeader className="pb-2">
            <CardTitle className="text-heading flex items-center gap-2 font-display">
              <AlertTriangle className="h-4 w-4 text-[hsl(var(--destructive-vivid))]" />
              Volume fora do padrão nas últimas 24 h
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1" data-testid="alertas-pii">
            {(suspeitos.data ?? []).map((s, i) => (
              <p key={`${s.user_id}-${s.janela}-${i}`} className="text-sm font-body">
                <strong>{s.user_id ? nomeOperador(s.user_id) : '—'}</strong> — {s.total_registros ?? 0} registro(s) de{' '}
                {s.tabela} por {ROTULO_ACAO[s.acao ?? ''] ?? s.acao} em {s.janela ? dataHoraBr(s.janela) : '—'}
              </p>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {alertas.isError ? (
        <EstadoErroConsulta
          variante="compacto"
          titulo="Não foi possível carregar o histórico de alertas"
          descricao="Os alertas já registrados não responderam; a ausência de alerta acima não significa que não houve."
          onTentarNovamente={() => void alertas.refetch()}
          data-testid="erro-alertas-pii"
        />
      ) : alertasHistoricos.length > 0 ? (
        <Card className="rounded-2xl border border-[hsl(var(--warning)/0.4)]">
          <CardHeader className="pb-2">
            <CardTitle className="text-heading flex items-center gap-2 font-display">
              <AlertTriangle className="h-4 w-4 text-[hsl(var(--warning))]" />
              Alertas já registrados nos últimos {DIAS_ALERTAS_PII} dias ({alertasHistoricos.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1" data-testid="historico-alertas-pii">
            {alertasHistoricos.map((a) => (
              <p key={a.id} className="text-sm font-body">
                <strong>{nomeOperador(a.user_id)}</strong> — {a.total_registros} registro(s) de {a.tabela} por{' '}
                {ROTULO_ACAO[a.acao] ?? a.acao} em {dataHoraBr(a.janela)}
              </p>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card className="rounded-2xl border">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 font-display">
              <Fingerprint className="h-4 w-4 text-primary" /> Trilha de acesso a dados pessoais
            </CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Quem consultou, exportou, imprimiu ou baixou dado pessoal — evidência do art. 37 da LGPD.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void eventos.refetch();
                void suspeitos.refetch();
                void alertas.refetch();
              }}
              disabled={eventos.isFetching}
              data-testid="recarregar-trilha"
            >
              {eventos.isFetching ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
              <span className="ml-2">Atualizar</span>
            </Button>
            <Button variant="outline" size="sm" onClick={exportar} data-testid="exportar-trilha">
              <FileDown className="h-4 w-4" />
              <span className="ml-2">CSV</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <Label htmlFor="trilha-de" className="text-xs">
                De
              </Label>
              <Input
                id="trilha-de"
                type="date"
                value={filtro.de ?? ''}
                onChange={(e) => setFiltro((f) => ({ ...f, de: e.target.value || undefined }))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="trilha-ate" className="text-xs">
                Até
              </Label>
              <Input
                id="trilha-ate"
                type="date"
                value={filtro.ate ?? ''}
                onChange={(e) => setFiltro((f) => ({ ...f, ate: e.target.value || undefined }))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={idAcao} className="text-xs">
                Ação
              </Label>
              <Select
                value={filtro.acao ?? TODOS}
                onValueChange={(v) => setFiltro((f) => ({ ...f, acao: v === TODOS ? undefined : v }))}
              >
                <SelectTrigger id={idAcao} aria-label="Ação">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todas</SelectItem>
                  {ACOES.map((a) => (
                    <SelectItem key={a} value={a}>
                      {ROTULO_ACAO[a]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor={idTabelaFiltro} className="text-xs">
                Tabela
              </Label>
              <Select
                value={filtro.tabela ?? TODOS}
                onValueChange={(v) => setFiltro((f) => ({ ...f, tabela: v === TODOS ? undefined : v }))}
              >
                <SelectTrigger id={idTabelaFiltro} aria-label="Tabela">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todas</SelectItem>
                  {tabelasVistas.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor={idOperador} className="text-xs">
                Operador
              </Label>
              <Select
                value={filtro.userId ?? TODOS}
                onValueChange={(v) => setFiltro((f) => ({ ...f, userId: v === TODOS ? undefined : v }))}
              >
                <SelectTrigger id={idOperador} aria-label="Operador">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todos</SelectItem>
                  {(operadores.data ?? []).map((o) => (
                    <SelectItem key={o.userId} value={o.userId}>
                      {o.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {eventos.isError ? (
            <EstadoErroConsulta
              variante="compacto"
              titulo="Não foi possível carregar a trilha de acesso"
              onTentarNovamente={() => void eventos.refetch()}
              data-testid="erro-trilha-pii"
            />
          ) : (
            <>
              <div className="flex flex-wrap gap-4 text-sm font-body">
                <span className="flex items-center gap-1.5">
                  <Eye className="h-4 w-4 text-muted-foreground" /> {(eventos.data ?? []).length} evento(s)
                </span>
                <span>{totalRegistros} registro(s) de pessoas tocados</span>
                <span className="flex items-center gap-1.5">
                  <Download className="h-4 w-4 text-muted-foreground" /> {saidas} saída(s) de dados
                </span>
                {(eventos.data ?? []).length >= LIMITE_TRILHA ? (
                  <Badge variant="warning">Mostrando os {LIMITE_TRILHA} mais recentes — estreite o período</Badge>
                ) : null}
              </div>

              <Table data-testid="tabela-trilha-pii">
                <TableHeader>
                  <TableRow>
                    <TableHead>Data e hora</TableHead>
                    <TableHead>Operador</TableHead>
                    <TableHead>Ação</TableHead>
                    <TableHead>Tabela</TableHead>
                    <TableHead className="text-right">Registros</TableHead>
                    <TableHead>Registro</TableHead>
                    <TableHead>IP</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {eventos.isLoading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                        Carregando…
                      </TableCell>
                    </TableRow>
                  ) : (eventos.data ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                        Nenhum acesso a dado pessoal registrado neste filtro.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (eventos.data ?? []).map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="whitespace-nowrap">{dataHoraBr(e.created_at)}</TableCell>
                        <TableCell className="max-w-[14rem] truncate" title={e.user_id}>
                          {nomeOperador(e.user_id)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={acaoEhSaidaDeDados(e.acao) ? 'warning' : 'secondary'}>
                            {ROTULO_ACAO[e.acao] ?? e.acao}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{e.tabela}</TableCell>
                        <TableCell className="text-right">{e.registro_count}</TableCell>
                        <TableCell className="max-w-[12rem] truncate font-mono text-xs" title={e.registro_id ?? ''}>
                          {e.registro_id ?? '—'}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{e.ip ?? '—'}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
