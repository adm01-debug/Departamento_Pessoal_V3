/**
 * GOVERNANÇA DE DADOS PESSOAIS — porta de entrada do catálogo LGPD
 * (`public.dp_data_catalog`) e da política de auditoria (`public.dp_audit_config`).
 *
 * Rota sugerida: `/governanca-dados` (registrada pelo orquestrador).
 */
import { useId, useMemo, useState } from 'react';
import { PageLayout } from '@/components/layout';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { EmptyList, EmptySearch } from '@/components/ui/empty-state';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { TableSkeleton } from '@/components/ui/module-skeleton';
import { ClipboardList, Lock, Pencil, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { useDataCatalog, type EntradaCatalogoComEstado } from '@/hooks/useDataCatalog';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { useAuditConfig, type ConfigAuditoria } from '@/hooks/useAuditConfig';
import { TABLE_COLUMNS } from '@/schemas/tableColumns';
import {
  BASES_LEGAIS_LGPD,
  SENSIBILIDADES_PII,
  TITULARES_DADOS,
  type AuditoriaConfigValores,
  type BaseLegalLgpd,
  type SensibilidadePii,
  type TitularDados,
} from '@/schemas/governancaDados';
import { toast } from 'sonner';

const TODOS = '__todos__';
const SEM_BASE_LEGAL = '__sem_base__';

const SENSIBILIDADE_LABEL: Record<SensibilidadePii, string> = {
  publico: 'Público',
  interno: 'Interno',
  confidencial: 'Confidencial',
  sensivel: 'Sensível',
  critico: 'Crítico',
};

const BASE_LEGAL_LABEL: Record<BaseLegalLgpd, string> = {
  consentimento: 'Consentimento',
  cumprimento_obrigacao_legal: 'Obrigação legal',
  execucao_contrato: 'Execução de contrato',
  exercicio_direitos: 'Exercício de direitos',
  protecao_vida: 'Proteção da vida',
  tutela_saude: 'Tutela da saúde',
  legitimo_interesse: 'Legítimo interesse',
  protecao_credito: 'Proteção ao crédito',
};

const TITULAR_LABEL: Record<TitularDados, string> = {
  colaborador: 'Colaborador',
  candidato: 'Candidato',
  dependente: 'Dependente',
  terceiro: 'Terceiro',
};

function variantePorSensibilidade(
  sensibilidade: SensibilidadePii
): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (sensibilidade === 'critico') return 'destructive';
  if (sensibilidade === 'sensivel') return 'default';
  if (sensibilidade === 'confidencial') return 'secondary';
  return 'outline';
}

function rotuloBaseLegal(baseLegal: string): string {
  if (!baseLegal) return 'Não declarada';
  return BASE_LEGAL_LABEL[baseLegal as BaseLegalLgpd] ?? baseLegal;
}

interface FormCatalogo {
  table_name: string;
  column_name: string;
  sensitivity: SensibilidadePii;
  lgpd_category: string;
  legal_basis: string;
  data_subject: TitularDados;
  retention_days: string;
  encrypted: boolean;
  mascarada: boolean;
  masking_rule: string;
  notes: string;
  justificativa: string;
}

const FORM_VAZIO: FormCatalogo = {
  table_name: '',
  column_name: '',
  sensitivity: 'interno',
  lgpd_category: '',
  legal_basis: '',
  data_subject: 'colaborador',
  retention_days: '',
  encrypted: false,
  mascarada: false,
  masking_rule: '',
  notes: '',
  justificativa: '',
};

function formDaEntrada(entrada: EntradaCatalogoComEstado): FormCatalogo {
  return {
    table_name: entrada.table_name,
    column_name: entrada.column_name,
    sensitivity: entrada.sensitivity,
    lgpd_category: entrada.lgpd_category,
    legal_basis: entrada.legal_basis,
    data_subject: (TITULARES_DADOS as readonly string[]).includes(entrada.data_subject)
      ? (entrada.data_subject as TitularDados)
      : 'colaborador',
    retention_days: entrada.retention_days === null ? '' : String(entrada.retention_days),
    encrypted: entrada.encrypted,
    mascarada: !!entrada.masking_rule,
    masking_rule: entrada.masking_rule ?? '',
    notes: entrada.notes ?? '',
    justificativa: '',
  };
}

const CONFIG_VAZIA = {
  table_name: '',
  audit_reads: false,
  audit_writes: true,
  audit_ddl: true,
  enabled: true,
  notes: '',
};

export default function GovernancaDadosPage() {
  const [aba, setAba] = useAbaNaUrl('catalogo', ['catalogo', 'auditoria']);
  const idTabela = useId();
  const idColuna = useId();
  const idSensibilidade = useId();
  const idFinalidade = useId();
  const idBaseLegal = useId();
  const idTitular = useId();
  const idRetencao = useId();
  const idMascara = useId();
  const idFiltroSensibilidade = useId();
  const idFiltroTabela = useId();
  const idFiltroBaseLegal = useId();
  const idObservacao = useId();
  const idJustificativa = useId();
  const idBusca = useId();
  const idNovaTabela = useId();
  const idNotaPolitica = useId();

  const catalogo = useDataCatalog();
  const auditoria = useAuditConfig();

  const [busca, setBusca] = useState('');
  const [filtroSensibilidade, setFiltroSensibilidade] = useState<string>(TODOS);
  const [filtroTabela, setFiltroTabela] = useState<string>(TODOS);
  const [filtroBaseLegal, setFiltroBaseLegal] = useState<string>(TODOS);

  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState<EntradaCatalogoComEstado | null>(null);
  const [form, setForm] = useState<FormCatalogo>(FORM_VAZIO);
  const [excluindo, setExcluindo] = useState<EntradaCatalogoComEstado | null>(null);

  const [politicaAberta, setPoliticaAberta] = useState(false);
  const [formPolitica, setFormPolitica] = useState(CONFIG_VAZIA);

  const tabelasCatalogadas = useMemo(
    () => Array.from(new Set(catalogo.entradas.map((e) => e.table_name))).sort((a, b) => a.localeCompare(b)),
    [catalogo.entradas]
  );

  const basesLegaisEmUso = useMemo(
    () =>
      Array.from(new Set(catalogo.entradas.map((e) => e.legal_basis).filter((b) => b.length > 0))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [catalogo.entradas]
  );

  const entradasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return catalogo.entradas.filter((e) => {
      if (filtroSensibilidade !== TODOS && e.sensitivity !== filtroSensibilidade) return false;
      if (filtroTabela !== TODOS && e.table_name !== filtroTabela) return false;
      if (filtroBaseLegal === SEM_BASE_LEGAL && e.legal_basis.length > 0) return false;
      if (filtroBaseLegal !== TODOS && filtroBaseLegal !== SEM_BASE_LEGAL && e.legal_basis !== filtroBaseLegal)
        return false;
      if (!termo) return true;
      return (
        e.table_name.toLowerCase().includes(termo) ||
        e.column_name.toLowerCase().includes(termo) ||
        e.lgpd_category.toLowerCase().includes(termo) ||
        e.legal_basis.toLowerCase().includes(termo)
      );
    });
  }, [catalogo.entradas, busca, filtroSensibilidade, filtroTabela, filtroBaseLegal]);

  /**
   * Retenção por tabela vem do catálogo: `dp_audit_config` não tem coluna de
   * retenção, e o prazo do dado é o que está declarado em `dp_data_catalog`.
   */
  const retencaoPorTabela = useMemo(() => {
    const mapa = new Map<string, number[]>();
    for (const entrada of catalogo.entradas) {
      if (entrada.retention_days === null) continue;
      const atual = mapa.get(entrada.table_name) ?? [];
      atual.push(entrada.retention_days);
      mapa.set(entrada.table_name, atual);
    }
    return mapa;
  }, [catalogo.entradas]);

  const retencaoDaTabela = (tableName: string): string => {
    const prazos = retencaoPorTabela.get(tableName);
    if (!prazos?.length) return '—';
    const menor = Math.min(...prazos);
    const maior = Math.max(...prazos);
    return menor === maior ? `${menor}` : `${menor}–${maior}`;
  };

  const tabelasSemPolitica = useMemo(() => {
    const configuradas = new Set(auditoria.configs.map((c) => c.table_name));
    return Object.keys(TABLE_COLUMNS)
      .filter((t) => !configuradas.has(t))
      .sort((a, b) => a.localeCompare(b));
  }, [auditoria.configs]);

  const limparFiltros = () => {
    setBusca('');
    setFiltroSensibilidade(TODOS);
    setFiltroTabela(TODOS);
    setFiltroBaseLegal(TODOS);
  };

  const abrirNovaEntrada = () => {
    setEditando(null);
    setForm(FORM_VAZIO);
    setFormAberto(true);
  };

  const abrirEdicao = (entrada: EntradaCatalogoComEstado) => {
    setEditando(entrada);
    setForm(formDaEntrada(entrada));
    setFormAberto(true);
  };

  const fecharForm = (aberto: boolean) => {
    setFormAberto(aberto);
    if (!aberto) {
      setEditando(null);
      setForm(FORM_VAZIO);
    }
  };

  const salvarEntrada = async () => {
    const texto = form.retention_days.trim();
    if (texto !== '' && !Number.isInteger(Number(texto))) {
      toast.error('A retenção deve ser informada em dias inteiros.');
      return;
    }
    const retencao = texto === '' ? null : Number(texto);
    const comuns = {
      table_name: form.table_name,
      column_name: form.column_name,
      sensitivity: form.sensitivity,
      lgpd_category: form.lgpd_category,
      legal_basis: form.legal_basis,
      data_subject: form.data_subject,
      retention_days: retencao,
      encrypted: form.encrypted,
      mascarada: form.mascarada,
      masking_rule: form.masking_rule.trim() === '' ? null : form.masking_rule,
      notes: form.notes.trim() === '' ? null : form.notes,
    };
    try {
      if (editando) {
        await catalogo.atualizar({
          id: editando.id,
          valores: {
            ...comuns,
            retention_days_anterior: editando.retention_days,
            justificativa: form.justificativa,
          },
        });
      } else {
        await catalogo.criar(comuns);
      }
      fecharForm(false);
    } catch {
      // A mensagem real já foi para a tela pelo onError da mutation.
    }
  };

  const confirmarExclusao = async () => {
    if (!excluindo) return;
    try {
      await catalogo.excluir({ id: excluindo.id, tableName: excluindo.table_name });
      setExcluindo(null);
    } catch {
      // Bloqueio de regra de negócio e falha de banco já foram informados na tela.
    }
  };

  const alternarPolitica = (
    config: ConfigAuditoria,
    campo: 'audit_reads' | 'audit_writes' | 'audit_ddl' | 'enabled',
    valor: boolean
  ) => {
    const valores: AuditoriaConfigValores = {
      table_name: config.table_name,
      audit_reads: campo === 'audit_reads' ? valor : config.audit_reads,
      audit_writes: campo === 'audit_writes' ? valor : config.audit_writes,
      audit_ddl: campo === 'audit_ddl' ? valor : config.audit_ddl,
      enabled: campo === 'enabled' ? valor : config.enabled,
      notes: config.notes,
    };
    void auditoria.atualizar({ id: config.id, valores }).catch(() => undefined);
  };

  const desativarAuditoriaDaTabela = (tableName: string) => {
    const config = auditoria.configs.find((c) => c.table_name === tableName);
    if (!config) {
      toast.error(`A tabela ${tableName} não está na política de auditoria.`);
      return;
    }
    alternarPolitica(config, 'enabled', false);
    setExcluindo(null);
  };

  const salvarNovaPolitica = async () => {
    try {
      await auditoria.criar({
        table_name: formPolitica.table_name,
        audit_reads: formPolitica.audit_reads,
        audit_writes: formPolitica.audit_writes,
        audit_ddl: formPolitica.audit_ddl,
        enabled: formPolitica.enabled,
        notes: formPolitica.notes.trim() === '' ? null : formPolitica.notes,
      });
      setPoliticaAberta(false);
      setFormPolitica(CONFIG_VAZIA);
    } catch {
      // Erro já exibido pelo onError da mutation.
    }
  };

  const semPermissao = !catalogo.podeEscrever;

  return (
    <PageLayout
      title="Governança de Dados"
      description="Catálogo de dados pessoais (LGPD Art. 37) e política de auditoria por tabela."
      icon={<ShieldCheck className="h-5 w-5 text-white" />}
      gradient="from-emerald-500 to-teal-600"
    >
      {semPermissao && (
        <Card className="mb-4 border-dashed">
          <CardContent className="flex items-center gap-3 py-4 text-sm text-muted-foreground">
            <Lock className="h-4 w-4" aria-hidden="true" />
            Você está vendo o catálogo em modo leitura: alterar exige papel DPO ou administrador.
          </CardContent>
        </Card>
      )}

      <Tabs value={aba} onValueChange={setAba} className="space-y-4">
        {' '}
        <TabsList className="p-1">
          <TabsTrigger value="catalogo">Catálogo de dados pessoais</TabsTrigger>
          <TabsTrigger value="auditoria">Política de auditoria</TabsTrigger>
        </TabsList>
        <TabsContent value="catalogo" className="mt-0 space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
              <div className="relative min-w-[220px]">
                <Label htmlFor={idBusca} className="text-xs text-muted-foreground">
                  Buscar
                </Label>
                <Search className="pointer-events-none absolute left-3 top-[30px] h-4 w-4 text-muted-foreground" />
                <Input
                  id={idBusca}
                  className="pl-9"
                  placeholder="Tabela, coluna, finalidade..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                />
              </div>

              <div className="min-w-[170px]">
                <Label htmlFor={idFiltroSensibilidade} className="text-xs text-muted-foreground">
                  Sensibilidade
                </Label>
                <Select value={filtroSensibilidade} onValueChange={setFiltroSensibilidade}>
                  <SelectTrigger id={idFiltroSensibilidade} aria-label="Filtrar por sensibilidade">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TODOS}>Todas</SelectItem>
                    {SENSIBILIDADES_PII.map((s) => (
                      <SelectItem key={s} value={s}>
                        {SENSIBILIDADE_LABEL[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-[180px]">
                <Label htmlFor={idFiltroTabela} className="text-xs text-muted-foreground">
                  Tabela
                </Label>
                <Select value={filtroTabela} onValueChange={setFiltroTabela}>
                  <SelectTrigger id={idFiltroTabela} aria-label="Filtrar por tabela">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TODOS}>Todas</SelectItem>
                    {tabelasCatalogadas.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-[190px]">
                <Label htmlFor={idFiltroBaseLegal} className="text-xs text-muted-foreground">
                  Base legal
                </Label>
                <Select value={filtroBaseLegal} onValueChange={setFiltroBaseLegal}>
                  <SelectTrigger id={idFiltroBaseLegal} aria-label="Filtrar por base legal">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TODOS}>Todas</SelectItem>
                    <SelectItem value={SEM_BASE_LEGAL}>Não declarada</SelectItem>
                    {basesLegaisEmUso.map((b) => (
                      <SelectItem key={b} value={b}>
                        {rotuloBaseLegal(b)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button onClick={abrirNovaEntrada} disabled={semPermissao} className="rounded-xl">
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Nova entrada
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-heading">
                Inventário de dados pessoais
                {!catalogo.isLoading && !catalogo.isError && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    {entradasFiltradas.length} de {catalogo.entradas.length}
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {catalogo.isLoading ? (
                <TableSkeleton rows={5} columns={7} />
              ) : catalogo.isError ? (
                <EstadoErroConsulta
                  variante="compacto"
                  descricao={catalogo.erro ?? undefined}
                  onTentarNovamente={catalogo.refetch}
                />
              ) : catalogo.entradas.length === 0 ? (
                <EmptyList
                  entityName="dado pessoal catalogado"
                  onCreate={semPermissao ? undefined : abrirNovaEntrada}
                />
              ) : entradasFiltradas.length === 0 ? (
                <EmptySearch search={busca} onClear={limparFiltros} />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tabela</TableHead>
                      <TableHead>Coluna</TableHead>
                      <TableHead>Sensibilidade</TableHead>
                      <TableHead>Finalidade</TableHead>
                      <TableHead>Base legal</TableHead>
                      <TableHead>Retenção</TableHead>
                      <TableHead>Máscara</TableHead>
                      <TableHead>Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entradasFiltradas.map((entrada) => (
                      <TableRow key={entrada.id}>
                        <TableCell className="font-mono text-xs">
                          {entrada.table_name}
                          {!entrada.tabelaExiste && (
                            <Badge variant="outline" className="ml-2">
                              tabela inexistente
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{entrada.column_name}</TableCell>
                        <TableCell>
                          <Badge variant={variantePorSensibilidade(entrada.sensitivity)}>
                            {SENSIBILIDADE_LABEL[entrada.sensitivity]}
                          </Badge>
                        </TableCell>
                        <TableCell>{entrada.lgpd_category}</TableCell>
                        <TableCell>{rotuloBaseLegal(entrada.legal_basis)}</TableCell>
                        <TableCell>
                          {entrada.retention_days === null ? 'Sem prazo' : `${entrada.retention_days} dias`}
                        </TableCell>
                        <TableCell>{entrada.masking_rule ?? '—'}</TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={semPermissao}
                              aria-label={`Editar ${entrada.table_name}.${entrada.column_name}`}
                              onClick={() => abrirEdicao(entrada)}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={semPermissao}
                              aria-label={`Excluir ${entrada.table_name}.${entrada.column_name}`}
                              onClick={() => setExcluindo(entrada)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="auditoria" className="mt-0 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              O que registrar por tabela. A retenção exibida é o prazo declarado no catálogo para as colunas daquela
              tabela.
            </p>
            <Button
              onClick={() => setPoliticaAberta(true)}
              disabled={!auditoria.podeEscrever}
              variant="outline"
              className="rounded-xl"
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Incluir tabela
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-heading">Tabelas auditadas</CardTitle>
            </CardHeader>
            <CardContent>
              {auditoria.isLoading ? (
                <TableSkeleton rows={3} columns={6} />
              ) : auditoria.isError ? (
                <EstadoErroConsulta
                  variante="compacto"
                  descricao={auditoria.erro ?? undefined}
                  onTentarNovamente={auditoria.refetch}
                />
              ) : auditoria.configs.length === 0 ? (
                <EmptyList entityName="tabela na política de auditoria" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tabela</TableHead>
                      <TableHead>Retenção (dias)</TableHead>
                      <TableHead>Leitura</TableHead>
                      <TableHead>Escrita</TableHead>
                      <TableHead>DDL</TableHead>
                      <TableHead>Ativa</TableHead>
                      <TableHead>Observação</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditoria.configs.map((config) => {
                      const gravando = auditoria.tabelaEmGravacao === config.table_name;
                      const bloqueado = !auditoria.podeEscrever || gravando;
                      return (
                        <TableRow key={config.id}>
                          <TableCell className="font-mono text-xs">{config.table_name}</TableCell>
                          <TableCell>{retencaoDaTabela(config.table_name)}</TableCell>
                          <TableCell>
                            <Switch
                              checked={config.audit_reads}
                              disabled={bloqueado}
                              aria-label={`Auditar leitura em ${config.table_name}`}
                              onCheckedChange={(v) => alternarPolitica(config, 'audit_reads', v)}
                            />
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={config.audit_writes}
                              disabled={bloqueado}
                              aria-label={`Auditar escrita em ${config.table_name}`}
                              onCheckedChange={(v) => alternarPolitica(config, 'audit_writes', v)}
                            />
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={config.audit_ddl}
                              disabled={bloqueado}
                              aria-label={`Auditar DDL em ${config.table_name}`}
                              onCheckedChange={(v) => alternarPolitica(config, 'audit_ddl', v)}
                            />
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={config.enabled}
                              disabled={bloqueado}
                              aria-label={`Política ativa para ${config.table_name}`}
                              onCheckedChange={(v) => alternarPolitica(config, 'enabled', v)}
                            />
                          </TableCell>
                          <TableCell className="max-w-[240px] text-xs text-muted-foreground">
                            {config.notes ?? '—'}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={formAberto} onOpenChange={fecharForm}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar entrada do catálogo' : 'Nova entrada do catálogo'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={idTabela}>Tabela</Label>
                <Input
                  id={idTabela}
                  value={form.table_name}
                  onChange={(e) => setForm({ ...form, table_name: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor={idColuna}>Coluna</Label>
                <Input
                  id={idColuna}
                  value={form.column_name}
                  onChange={(e) => setForm({ ...form, column_name: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={idSensibilidade}>Sensibilidade</Label>
                <Select
                  value={form.sensitivity}
                  onValueChange={(v) => setForm({ ...form, sensitivity: v as SensibilidadePii })}
                >
                  <SelectTrigger id={idSensibilidade}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SENSIBILIDADES_PII.map((s) => (
                      <SelectItem key={s} value={s}>
                        {SENSIBILIDADE_LABEL[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor={idBaseLegal}>Base legal (LGPD)</Label>
                <Select
                  value={form.legal_basis === '' ? SEM_BASE_LEGAL : form.legal_basis}
                  onValueChange={(v) => setForm({ ...form, legal_basis: v === SEM_BASE_LEGAL ? '' : v })}
                >
                  <SelectTrigger id={idBaseLegal}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SEM_BASE_LEGAL}>Não declarada</SelectItem>
                    {BASES_LEGAIS_LGPD.map((b) => (
                      <SelectItem key={b} value={b}>
                        {BASE_LEGAL_LABEL[b]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={idFinalidade}>Finalidade (categoria LGPD)</Label>
                <Input
                  id={idFinalidade}
                  value={form.lgpd_category}
                  onChange={(e) => setForm({ ...form, lgpd_category: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor={idTitular}>Titular</Label>
                <Select
                  value={form.data_subject}
                  onValueChange={(v) => setForm({ ...form, data_subject: v as TitularDados })}
                >
                  <SelectTrigger id={idTitular}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TITULARES_DADOS.map((t) => (
                      <SelectItem key={t} value={t}>
                        {TITULAR_LABEL[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={idRetencao}>Retenção (dias)</Label>
                <Input
                  id={idRetencao}
                  type="number"
                  min={1}
                  placeholder="Sem prazo definido"
                  value={form.retention_days}
                  onChange={(e) => setForm({ ...form, retention_days: e.target.value })}
                />
              </div>
              <div className="flex items-end gap-4 pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.mascarada}
                    aria-label="Coluna mascarada"
                    onCheckedChange={(c) => setForm({ ...form, mascarada: !!c })}
                  />
                  Mascarada
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.encrypted}
                    aria-label="Coluna criptografada"
                    onCheckedChange={(c) => setForm({ ...form, encrypted: !!c })}
                  />
                  Criptografada
                </label>
              </div>
            </div>

            {form.mascarada && (
              <div>
                <Label htmlFor={idMascara}>Regra de máscara</Label>
                <Input
                  id={idMascara}
                  placeholder="Ex.: ***.***.***-XX"
                  value={form.masking_rule}
                  onChange={(e) => setForm({ ...form, masking_rule: e.target.value })}
                />
              </div>
            )}

            <div>
              <Label htmlFor={idObservacao}>Observações</Label>
              <Textarea
                id={idObservacao}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            {editando && (
              <div>
                <Label htmlFor={idJustificativa}>Justificativa (obrigatória ao reduzir a retenção)</Label>
                <Textarea
                  id={idJustificativa}
                  placeholder="Por que o prazo de guarda pode ser menor?"
                  value={form.justificativa}
                  onChange={(e) => setForm({ ...form, justificativa: e.target.value })}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => fecharForm(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void salvarEntrada()} disabled={catalogo.isSalvando || semPermissao}>
              {editando ? 'Salvar' : 'Cadastrar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={politicaAberta} onOpenChange={setPoliticaAberta}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Incluir tabela na política de auditoria</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor={idNovaTabela}>Tabela</Label>
              <Select
                value={formPolitica.table_name}
                onValueChange={(v) => setFormPolitica({ ...formPolitica, table_name: v })}
              >
                <SelectTrigger id={idNovaTabela}>
                  <SelectValue placeholder="Selecione a tabela" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {tabelasSemPolitica.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-wrap gap-5">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Switch
                  checked={formPolitica.audit_reads}
                  aria-label="Auditar leitura na nova tabela"
                  onCheckedChange={(v) => setFormPolitica({ ...formPolitica, audit_reads: v })}
                />
                Leitura
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Switch
                  checked={formPolitica.audit_writes}
                  aria-label="Auditar escrita na nova tabela"
                  onCheckedChange={(v) => setFormPolitica({ ...formPolitica, audit_writes: v })}
                />
                Escrita
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Switch
                  checked={formPolitica.audit_ddl}
                  aria-label="Auditar DDL na nova tabela"
                  onCheckedChange={(v) => setFormPolitica({ ...formPolitica, audit_ddl: v })}
                />
                DDL
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Switch
                  checked={formPolitica.enabled}
                  aria-label="Política ativa na nova tabela"
                  onCheckedChange={(v) => setFormPolitica({ ...formPolitica, enabled: v })}
                />
                Ativa
              </label>
            </div>
            <div>
              <Label htmlFor={idNotaPolitica}>Observações</Label>
              <Textarea
                id={idNotaPolitica}
                value={formPolitica.notes}
                onChange={(e) => setFormPolitica({ ...formPolitica, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPoliticaAberta(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void salvarNovaPolitica()} disabled={auditoria.isSalvando}>
              <ClipboardList className="mr-2 h-4 w-4" aria-hidden="true" /> Incluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!excluindo} onOpenChange={(aberto) => !aberto && setExcluindo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir {excluindo?.table_name}.{excluindo?.column_name} do catálogo?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {excluindo?.tabelaExiste
                ? 'A tabela ainda existe no banco, então o tratamento continua acontecendo e a entrada não pode ser apagada. Desative a auditoria dessa tabela em vez de excluir.'
                : 'A tabela catalogada não existe mais no banco: a entrada é resíduo e pode sair do inventário.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            {excluindo?.tabelaExiste ? (
              <AlertDialogAction
                disabled={!auditoria.podeEscrever}
                onClick={(ev) => {
                  ev.preventDefault();
                  if (excluindo) desativarAuditoriaDaTabela(excluindo.table_name);
                }}
              >
                Desativar auditoria da tabela
              </AlertDialogAction>
            ) : (
              <AlertDialogAction
                disabled={catalogo.isExcluindo}
                onClick={(ev) => {
                  ev.preventDefault();
                  void confirmarExclusao();
                }}
              >
                Excluir
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageLayout>
  );
}
