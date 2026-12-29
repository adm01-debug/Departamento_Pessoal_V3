import { StatusBadge } from '@/components/ui/status-badge';
import { PageTitle } from '@/components/PageTitle';
import { formatDateLocalISO, addDaysLocal, dataLocal } from '@/utils/dateLocal';
import { useEffect, useState, useId } from 'react';
import { useNow } from '@/hooks/useNow';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { lgpdService } from '@/services/lgpdService';
import { RetencaoLogsPanel } from '@/components/lgpd/RetencaoLogsPanel';
import { RetencaoAuditoriaPanel } from '@/components/lgpd/RetencaoAuditoriaPanel';
import { AlertasPiiPanel } from '@/components/lgpd/AlertasPiiPanel';
import { TrilhaAcessoPiiTab } from '@/components/lgpd/TrilhaAcessoPiiTab';
import { colaboradorService } from '@/services';
import { useEmpresas } from '@/hooks';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { lerTodasAsPaginas, type RespostaPagina } from '@/lib/paginacao';
import type { Tables } from '@/integrations/supabase/types';
import {
  Plus,
  ShieldCheck,
  FileSearch,
  Lock,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Database,
  Eye,
  Clock,
  ShieldAlert,
  Fingerprint,
} from 'lucide-react';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

const tipoConsentimento: Record<string, string> = {
  dados_pessoais: 'Dados Pessoais',
  dados_sensiveis: 'Dados Sensíveis',
  compartilhamento: 'Compartilhamento',
  marketing: 'Marketing',
};
const tipoSolicitacao: Record<string, string> = {
  acesso: 'Acesso aos Dados',
  retificacao: 'Retificação',
  exclusao: 'Exclusão',
  portabilidade: 'Portabilidade',
  revogacao: 'Revogação de Consentimento',
};

const MAPEAMENTO_DADOS = [
  {
    categoria: 'Dados Pessoais',
    tabela: 'colaboradores',
    campos: ['nome_completo', 'cpf', 'rg', 'data_nascimento', 'email', 'telefone'],
    base_legal: 'Execução de Contrato (Art. 7°, V)',
    finalidade: 'Gestão de RH e cumprimento de obrigações trabalhistas',
  },
  {
    categoria: 'Dados Bancários',
    tabela: 'colaboradores',
    campos: ['banco', 'agencia', 'conta', 'pix'],
    base_legal: 'Execução de Contrato (Art. 7°, V)',
    finalidade: 'Pagamento de salários e benefícios',
  },
  {
    categoria: 'Dados de Saúde',
    tabela: 'asos',
    campos: ['tipo_exame', 'resultado', 'cid', 'medico_nome'],
    base_legal: 'Obrigação Legal (Art. 7°, II)',
    finalidade: 'Cumprimento de NRs e saúde ocupacional',
  },
  {
    categoria: 'Dados de Dependentes',
    tabela: 'dependentes',
    campos: ['nome', 'cpf', 'parentesco', 'data_nascimento'],
    base_legal: 'Obrigação Legal (Art. 7°, II)',
    finalidade: 'IRRF, salário-família, plano de saúde',
  },
  {
    categoria: 'Dados Biométricos',
    tabela: 'batidas_ponto',
    campos: ['latitude', 'longitude', 'ip_address'],
    base_legal: 'Legítimo Interesse (Art. 7°, IX)',
    finalidade: 'Controle de jornada de trabalho',
  },
  {
    categoria: 'Dados de Candidatos',
    tabela: 'candidatos',
    campos: ['nome', 'email', 'curriculo_url', 'pretensao_salarial'],
    base_legal: 'Consentimento (Art. 7°, I)',
    finalidade: 'Processo seletivo',
  },
];

const PAGE_SIZE = 25;

export default function LGPDPage() {
  const [aba, setAba] = useAbaNaUrl('consentimentos', [
    'consentimentos',
    'solicitacoes',
    'mapeamento',
    'conformidade',
    'retencao',
    'alertas',
    'trilha',
  ]);
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const { empresaAtual } = useEmpresas();
  const now = useNow();
  const qc = useQueryClient();
  const [openSol, setOpenSol] = useState(false);
  const [formSol, setFormSol] = useState({ colaborador_id: '', tipo: 'acesso', descricao: '' });
  const [pageCons, setPageCons] = useState(1);
  const [pageSol, setPageSol] = useState(1);

  // Etapa 250: as duas listagens trazem só a página pedida (recorte e contagem
  // no servidor). Os cards usam contagens `head: true`, sem baixar linhas.
  const {
    data: paginaCons,
    isLoading: loadCons,
    isError: erroCons,
    refetch: recarregarCons,
  } = useQuery({
    queryKey: ['lgpd_consentimentos', empresaAtual?.id, pageCons],
    queryFn: () => lgpdService.listarConsentimentosPagina(empresaAtual!.id, pageCons, PAGE_SIZE),
    enabled: !!empresaAtual?.id,
  });
  const {
    data: paginaSol,
    isLoading: loadSol,
    isError: erroSol,
    refetch: recarregarSol,
  } = useQuery({
    queryKey: ['lgpd_solicitacoes', empresaAtual?.id, pageSol],
    queryFn: () => lgpdService.listarSolicitacoesPagina(empresaAtual!.id, pageSol, PAGE_SIZE),
    enabled: !!empresaAtual?.id,
  });
  const consentimentos = paginaCons?.linhas ?? [];
  const solicitacoes = paginaSol?.linhas ?? [];
  const totalCons = paginaCons?.total ?? 0;
  const totalSol = paginaSol?.total ?? 0;
  const totalPagesCons = Math.max(1, Math.ceil(totalCons / PAGE_SIZE));
  const totalPagesSol = Math.max(1, Math.ceil(totalSol / PAGE_SIZE));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a página fica fora do range depois de revogar/concluir a última linha; sem o clamp a tabela mostra vazio.
    if (pageCons > totalPagesCons) setPageCons(totalPagesCons);
  }, [pageCons, totalPagesCons]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- idem para a aba de solicitações.
    if (pageSol > totalPagesSol) setPageSol(totalPagesSol);
  }, [pageSol, totalPagesSol]);

  const { data: contagensLgpd } = useQuery({
    queryKey: ['lgpd_contagens', empresaAtual?.id, now],
    queryFn: async () => {
      const em5Dias = addDaysLocal(new Date(), 5);
      const [aceitosN, pendentesN, vencendoN] = await Promise.all([
        lgpdService.contarConsentimentos(empresaAtual!.id, true),
        lgpdService.contarSolicitacoes(empresaAtual!.id, { status: 'pendente' }),
        lgpdService.contarSolicitacoes(empresaAtual!.id, {
          status: 'pendente',
          prazoDe: formatDateLocalISO(new Date()),
          prazoAte: formatDateLocalISO(em5Dias),
        }),
      ]);
      return { aceitos: aceitosN, pendentes: pendentesN, vencendo: vencendoN };
    },
    enabled: !!empresaAtual?.id,
  });
  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores', empresaAtual?.id],
    queryFn: () => colaboradorService.list(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });
  // #43 — score dinâmico: evidências reais (RoPA/retencao + documentos)
  const { data: politicasRetencao = [] } = useQuery({
    queryKey: ['lgpd_politicas_retencao'],
    // Configuração global; só o recorte de 1000 faltava (etapa 250).
    queryFn: () =>
      lerTodasAsPaginas<Tables<'lgpd_politicas_retencao'>>(
        (inicio, fim) =>
          supabase.from('lgpd_politicas_retencao').select('*').order('id').range(inicio, fim) as unknown as PromiseLike<
            RespostaPagina<Tables<'lgpd_politicas_retencao'>>
          >,
        'políticas de retenção LGPD'
      ),
  });
  const { data: docsLgpd = [] } = useQuery({
    queryKey: ['documentos_lgpd', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('documentos')
        .select('id, nome, tipo')
        .eq('empresa_id', empresaAtual!.id);
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const criarSol = useMutation({
    mutationFn: () =>
      lgpdService.criarSolicitacao({
        ...formSol,
        empresa_id: empresaAtual?.id,
        prazo_legal: formatDateLocalISO(addDaysLocal(new Date(), 15)),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lgpd_solicitacoes'] });
      qc.invalidateQueries({ queryKey: ['lgpd_contagens'] });
      setOpenSol(false);
      toast.success('Solicitação LGPD registrada!');
      setFormSol({ colaborador_id: '', tipo: 'acesso', descricao: '' });
    },
    onError: () => toast.error('Erro ao registrar'),
  });

  const concluirSol = useMutation({
    mutationFn: (id: string) =>
      lgpdService.atualizarSolicitacao(
        id,
        { status: 'concluida', concluida_em: new Date().toISOString() },
        empresaAtual!.id
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lgpd_solicitacoes'] });
      qc.invalidateQueries({ queryKey: ['lgpd_contagens'] });
      toast.success('Solicitação concluída!');
    },
  });

  const revogar = useMutation({
    mutationFn: (id: string) => lgpdService.revogarConsentimento(id, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lgpd_consentimentos'] });
      qc.invalidateQueries({ queryKey: ['lgpd_contagens'] });
      toast.success('Consentimento revogado');
    },
  });

  const aceitos = contagensLgpd?.aceitos ?? 0;
  const pendentes = contagensLgpd?.pendentes ?? 0;
  const vencendo = contagensLgpd?.vencendo ?? 0;

  return (
    <>
      <PageTitle title="LGPD" description="Conformidade com Lei Geral de Proteção de Dados" />
      <PageLayout
        title="LGPD"
        description="Consentimentos, solicitações, mapeamento de dados e conformidade"
        icon={<ShieldCheck className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-info"
        actions={
          <Dialog open={openSol} onOpenChange={setOpenSol}>
            <DialogTrigger asChild>
              <Button className="rounded-xl font-body">
                <Plus className="mr-2 h-4 w-4" />
                Nova Solicitação
              </Button>
            </DialogTrigger>
            <DialogContent className="rounded-2xl">
              <DialogHeader>
                <DialogTitle>Solicitação LGPD (Art. 18)</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label className="font-body" htmlFor={`titular-colaborador-label-${uid}`}>
                    Titular (Colaborador)
                  </Label>
                  <Select
                    value={formSol.colaborador_id}
                    onValueChange={(v) => setFormSol((p) => ({ ...p, colaborador_id: v }))}
                  >
                    <SelectTrigger className="rounded-xl" id={`titular-colaborador-label-${uid}`}>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {colaboradores.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.nome_completo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="font-body" htmlFor={`tipo-de-solicita-o-label-${uid}`}>
                    Tipo de Solicitação
                  </Label>
                  <Select value={formSol.tipo} onValueChange={(v) => setFormSol((p) => ({ ...p, tipo: v }))}>
                    <SelectTrigger className="rounded-xl" id={`tipo-de-solicita-o-label-${uid}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(tipoSolicitacao).map(([k, v]) => (
                        <SelectItem key={k} value={k}>
                          {v}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="font-body" htmlFor={`descri-o-label-${uid}`}>
                    Descrição
                  </Label>
                  <Textarea
                    value={formSol.descricao}
                    onChange={(e) => setFormSol((p) => ({ ...p, descricao: e.target.value }))}
                    className="rounded-xl"
                    id={`descri-o-label-${uid}`}
                  />
                </div>
                <div className="p-3 bg-warning/5 rounded-xl border border-warning/20">
                  <p className="text-xs text-warning font-body flex items-center gap-2">
                    <Clock className="h-3 w-3" />
                    Prazo legal: 15 dias corridos (Art. 18, §5° LGPD)
                  </p>
                </div>
                <Button
                  className="w-full rounded-xl "
                  onClick={() => criarSol.mutate()}
                  disabled={!formSol.colaborador_id || criarSol.isPending}
                >
                  {criarSol.isPending ? 'Registrando...' : 'Registrar Solicitação'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        }
      >
        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
          {[
            {
              label: 'Consentimentos',
              value: totalCons,
              icon: ShieldCheck,
              gradient: 'from-primary to-primary-glow',
            },
            { label: 'Aceitos', value: aceitos, icon: CheckCircle, gradient: 'from-success to-success/70' },
            { label: 'Solicitações', value: totalSol, icon: FileSearch, gradient: 'from-info to-info/70' },
            { label: 'Pendentes', value: pendentes, icon: AlertTriangle, gradient: 'from-warning to-warning/70' },
            { label: 'Prazo Crítico', value: vencendo, icon: Clock, gradient: 'from-destructive to-destructive/70' },
          ].map(({ label, value, icon: Icon, gradient }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Card className="rounded-2xl overflow-hidden">
                <div className={cn('h-[2px] bg-gradient-to-r', gradient)} />
                <CardContent className="flex items-center gap-3">
                  <div className={cn('p-2 rounded-xl bg-gradient-to-br', gradient)}>
                    <Icon className="h-4 w-4 text-primary-foreground" />
                  </div>
                  <div>
                    <p className="text-lg font-bold font-display">{value}</p>
                    <p className="text-[10px] text-muted-foreground font-body">{label}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <Tabs value={aba} onValueChange={setAba}>
          {' '}
          <TabsList className="mb-4">
            <TabsTrigger value="consentimentos" className="font-body">
              <Lock className="mr-1 h-4 w-4" />
              Consentimentos
            </TabsTrigger>
            <TabsTrigger value="solicitacoes" className="font-body">
              <FileSearch className="mr-1 h-4 w-4" />
              Solicitações
            </TabsTrigger>
            <TabsTrigger value="mapeamento" className="font-body">
              <Database className="mr-1 h-4 w-4" />
              Mapeamento
            </TabsTrigger>
            <TabsTrigger value="conformidade" className="font-body">
              <Eye className="mr-1 h-4 w-4" />
              Conformidade
            </TabsTrigger>
            <TabsTrigger value="retencao" className="font-body">
              <Clock className="mr-1 h-4 w-4" />
              Retenção
            </TabsTrigger>
            <TabsTrigger value="alertas" className="font-body">
              <ShieldAlert className="mr-1 h-4 w-4" />
              Alertas de acesso
            </TabsTrigger>
            <TabsTrigger value="trilha" className="font-body">
              <Fingerprint className="mr-1 h-4 w-4" />
              Trilha de acesso
            </TabsTrigger>
          </TabsList>
          {/* Consentimentos */}
          <TabsContent value="consentimentos">
            {loadCons ? (
              <div className="flex justify-center p-8">
                <Spinner size="lg" />
              </div>
            ) : (
              <Card className="rounded-2xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="font-display">Colaborador</TableHead>
                      <TableHead className="font-display">Tipo</TableHead>
                      <TableHead className="font-display">Status</TableHead>
                      <TableHead className="font-display">Versão</TableHead>
                      <TableHead className="font-display">Aceito em</TableHead>
                      <TableHead className="font-display">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {erroCons ? (
                      <TableRow>
                        <TableCell colSpan={6} className="p-4">
                          <EstadoErroConsulta
                            variante="compacto"
                            titulo="Não foi possível carregar os consentimentos"
                            onTentarNovamente={() => void recarregarCons()}
                          />
                        </TableCell>
                      </TableRow>
                    ) : totalCons === 0 ? (
                      <TableEmpty colSpan={6} titulo="Nenhum consentimento registrado" />
                    ) : (
                      consentimentos.map((c) => (
                        <TableRow key={c.id} className="hover:bg-accent/30 transition-colors">
                          <TableCell className="font-body font-medium">{c.colaborador?.nome_completo || '—'}</TableCell>
                          <TableCell className="font-body text-sm">{tipoConsentimento[c.tipo] || c.tipo}</TableCell>
                          <TableCell>
                            {c.aceito ? (
                              <Badge className="bg-success/15 text-success border-0 font-body">
                                <CheckCircle className="h-3 w-3 mr-1" />
                                Aceito
                              </Badge>
                            ) : (
                              <Badge className="bg-destructive/15 text-destructive border-0 font-body">
                                <XCircle className="h-3 w-3 mr-1" />
                                Revogado
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="font-body text-sm">v{c.versao}</TableCell>
                          <TableCell className="text-xs font-body">
                            {c.aceito_em ? new Date(c.aceito_em).toLocaleDateString('pt-BR') : '—'}
                          </TableCell>
                          <TableCell>
                            {c.aceito && (
                              <ConfirmDialog
                                trigger={
                                  <Button size="sm" variant="ghost" className="text-destructive text-xs  rounded-lg">
                                    Revogar
                                  </Button>
                                }
                                titulo="Revogar este consentimento?"
                                descricao="Perde o consentimento registrado desta finalidade. Reversível por novo consentimento."
                                textoConfirmar="Revogar"
                                onConfirm={async () => {
                                  await revogar.mutateAsync(c.id);
                                }}
                                pendente={revogar.isPending}
                              />
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                <DataTablePagination
                  currentPage={pageCons}
                  totalPages={totalPagesCons}
                  totalItems={totalCons}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPageCons}
                />
              </Card>
            )}
          </TabsContent>
          {/* Solicitações */}
          <TabsContent value="solicitacoes">
            {loadSol ? (
              <div className="flex justify-center p-8">
                <Spinner size="lg" />
              </div>
            ) : (
              <Card className="rounded-2xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="font-display">Titular</TableHead>
                      <TableHead className="font-display">Tipo</TableHead>
                      <TableHead className="font-display">Status</TableHead>
                      <TableHead className="font-display">Prazo Legal</TableHead>
                      <TableHead className="font-display">Data</TableHead>
                      <TableHead className="font-display">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {erroSol ? (
                      <TableRow>
                        <TableCell colSpan={6} className="p-4">
                          <EstadoErroConsulta
                            variante="compacto"
                            titulo="Não foi possível carregar as solicitações"
                            onTentarNovamente={() => void recarregarSol()}
                          />
                        </TableCell>
                      </TableRow>
                    ) : totalSol === 0 ? (
                      <TableEmpty colSpan={6} titulo="Nenhuma solicitação" />
                    ) : (
                      solicitacoes.map((s) => {
                        const prazoCritico =
                          s.status === 'pendente' &&
                          s.prazo_legal &&
                          (dataLocal(s.prazo_legal).getTime() - now) / (1000 * 60 * 60 * 24) <= 5;
                        return (
                          <TableRow
                            key={s.id}
                            className={cn('hover:bg-accent/30 transition-colors', prazoCritico && 'bg-destructive/5')}
                          >
                            <TableCell className="font-body font-medium">
                              {s.colaborador?.nome_completo || '—'}
                            </TableCell>
                            <TableCell className="font-body text-sm">{tipoSolicitacao[s.tipo] || s.tipo}</TableCell>
                            <TableCell>
                              <StatusBadge status={s.status ?? 'pendente'} />
                            </TableCell>
                            <TableCell
                              className={cn('text-xs font-body', prazoCritico && 'text-destructive font-semibold')}
                            >
                              {s.prazo_legal || '—'}
                              {prazoCritico && ' ⚠️'}
                            </TableCell>
                            <TableCell className="text-xs font-body">
                              {s.created_at ? new Date(s.created_at).toLocaleDateString('pt-BR') : '—'}
                            </TableCell>
                            <TableCell>
                              {s.status === 'pendente' && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-xs  rounded-lg"
                                  onClick={() => concluirSol.mutate(s.id)}
                                  disabled={concluirSol.isPending && concluirSol.variables === s.id}
                                >
                                  Concluir
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
                <DataTablePagination
                  currentPage={pageSol}
                  totalPages={totalPagesSol}
                  totalItems={totalSol}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPageSol}
                />
              </Card>
            )}
          </TabsContent>
          {/* Mapeamento de Dados - NEW */}
          <TabsContent value="mapeamento">
            <div className="space-y-4">
              {MAPEAMENTO_DADOS.map((item, i) => (
                <motion.div
                  key={item.categoria}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                >
                  <Card className="rounded-2xl overflow-hidden">
                    <div className="h-[2px] bg-gradient-to-r from-primary to-info" />
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="p-2 rounded-xl bg-gradient-to-br from-primary to-info shrink-0">
                          <Database className="h-4 w-4 text-primary-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <p className="font-display font-bold text-sm">{item.categoria}</p>
                            <Badge variant="outline" className="text-[10px] font-body">
                              {item.tabela}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap gap-1.5 mb-3">
                            {item.campos.map((c) => (
                              <Badge key={c} variant="outline" className="text-[9px] font-body font-mono">
                                {c}
                              </Badge>
                            ))}
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px] font-body">
                            <div className="p-2 bg-muted/30 rounded-lg">
                              <span className="text-muted-foreground">Base Legal:</span>
                              <p className="font-medium mt-0.5">{item.base_legal}</p>
                            </div>
                            <div className="p-2 bg-muted/30 rounded-lg">
                              <span className="text-muted-foreground">Finalidade:</span>
                              <p className="font-medium mt-0.5">{item.finalidade}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </TabsContent>
          {/* Conformidade - NEW */}
          <TabsContent value="conformidade">
            <div className="space-y-4">
              <Card className="rounded-2xl">
                <CardHeader className="pb-2">
                  <CardTitle className="text-heading font-display flex items-center gap-2">
                    <Eye className="h-4 w-4 text-primary" />
                    Score de Conformidade LGPD
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {(() => {
                    const docTem = (re: RegExp) => docsLgpd.some((d) => re.test(`${d.tipo} ${d.nome}`));
                    const checks = [
                      { item: 'Consentimentos coletados', ok: totalCons > 0 },
                      { item: 'Solicitações de titulares registradas', ok: totalSol > 0 },
                      { item: 'Mapeamento de dados (RoPA)', ok: politicasRetencao.length > 0 },
                      {
                        item: 'Base legal definida para cada tratamento',
                        ok: politicasRetencao.length > 0 && politicasRetencao.every((p) => !!p.base_legal),
                      },
                      { item: 'Prazo de resposta ≤15 dias', ok: pendentes === 0 || vencendo === 0 },
                      { item: 'Encarregado (DPO) designado', ok: docTem(/dpo|encarregado/i) },
                      { item: 'Relatório de Impacto (RIPD)', ok: docTem(/ripd|impacto/i) },
                      { item: 'Política de Privacidade publicada', ok: docTem(/privacidade|politica/i) },
                    ];
                    const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
                    return (
                      <div>
                        <div className="flex items-center gap-4 mb-4">
                          <div className="relative w-20 h-20">
                            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 36 36">
                              <circle
                                cx="18"
                                cy="18"
                                r="15.5"
                                fill="none"
                                className="stroke-muted/20"
                                strokeWidth="3"
                              />
                              <circle
                                cx="18"
                                cy="18"
                                r="15.5"
                                fill="none"
                                className={cn(
                                  'stroke-current',
                                  score >= 75 ? 'text-success' : score >= 50 ? 'text-warning' : 'text-destructive'
                                )}
                                strokeWidth="3"
                                strokeDasharray={`${score} ${100 - score}`}
                                strokeLinecap="round"
                              />
                            </svg>
                            <span className="absolute inset-0 flex items-center justify-center font-display font-bold text-lg">
                              {score}%
                            </span>
                          </div>
                          <div>
                            <p className="font-display font-bold text-lg">
                              {score >= 75 ? 'Bom' : score >= 50 ? 'Regular' : 'Crítico'}
                            </p>
                            <p className="text-xs text-muted-foreground font-body">
                              {checks.filter((c) => c.ok).length} de {checks.length} itens em conformidade
                            </p>
                          </div>
                        </div>
                        <div className="space-y-2">
                          {checks.map((check, i) => (
                            <div key={i} className="flex items-center gap-3 text-sm font-body">
                              {check.ok ? (
                                <CheckCircle className="h-4 w-4 text-success shrink-0" />
                              ) : (
                                <XCircle className="h-4 w-4 text-destructive shrink-0" />
                              )}
                              <span className={cn(!check.ok && 'text-muted-foreground')}>{check.item}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>
<<<<<<< HEAD
              <Card className="rounded-2xl">
                <CardHeader className="pb-2">
                  <CardTitle className="text-heading font-display flex items-center gap-2">
                    <Download className="h-4 w-4 text-primary" />
                    Exportação auditada de dados
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-muted-foreground font-body">
                    Gera o arquivo no servidor, registra auditoria com hash do conteúdo e exige sessão com segundo fator
                    (AAL2). O CSV sai com proteção contra injeção de fórmula.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg font-body"
                      disabled={exportando || !empresaAtual?.id}
                      onClick={() =>
                        exportarDados({
                          action: 'colaboradores',
                          format: 'csv',
                          empresaId: empresaAtual!.id,
                        }).catch((e: unknown) =>
                          toast.error(e instanceof Error ? e.message : 'Falha ao exportar colaboradores')
                        )
                      }
                    >
                      {exportando ? <Spinner size="sm" className="mr-2" /> : <Download className="mr-2 h-4 w-4" />}
                      Colaboradores (CSV)
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg font-body"
                      disabled={exportando || !empresaAtual?.id}
                      onClick={() =>
                        exportarDados({
                          action: 'folha',
                          format: 'csv',
                          empresaId: empresaAtual!.id,
                        }).catch((e: unknown) =>
                          toast.error(e instanceof Error ? e.message : 'Falha ao exportar folhas')
                        )
                      }
                    >
                      {exportando ? <Spinner size="sm" className="mr-2" /> : <Download className="mr-2 h-4 w-4" />}
                      Folhas de pagamento (CSV)
                    </Button>
                  </div>
                  {!empresaAtual?.id && (
                    <p className="text-xs text-muted-foreground font-body">
                      Selecione uma empresa para exportar (um administrador pode exportar consolidado pela API).
                    </p>
                  )}
                </CardContent>
              </Card>
||||||| parent of 5521229533 (feat: retira a exportação de dados da tela e do servidor)
              <Card className="rounded-2xl">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-display flex items-center gap-2">
                    <Download className="h-4 w-4 text-primary" />
                    Exportação auditada de dados
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-muted-foreground font-body">
                    Gera o arquivo no servidor, registra auditoria com hash do conteúdo e exige sessão com segundo fator
                    (AAL2). O CSV sai com proteção contra injeção de fórmula.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg font-body"
                      disabled={exportando || !empresaAtual?.id}
                      onClick={() =>
                        exportarDados({
                          action: 'colaboradores',
                          format: 'csv',
                          empresaId: empresaAtual!.id,
                        }).catch((e: unknown) =>
                          toast.error(e instanceof Error ? e.message : 'Falha ao exportar colaboradores')
                        )
                      }
                    >
                      {exportando ? <Spinner size="sm" className="mr-2" /> : <Download className="mr-2 h-4 w-4" />}
                      Colaboradores (CSV)
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg font-body"
                      disabled={exportando || !empresaAtual?.id}
                      onClick={() =>
                        exportarDados({
                          action: 'folha',
                          format: 'csv',
                          empresaId: empresaAtual!.id,
                        }).catch((e: unknown) =>
                          toast.error(e instanceof Error ? e.message : 'Falha ao exportar folhas')
                        )
                      }
                    >
                      {exportando ? <Spinner size="sm" className="mr-2" /> : <Download className="mr-2 h-4 w-4" />}
                      Folhas de pagamento (CSV)
                    </Button>
                  </div>
                  {!empresaAtual?.id && (
                    <p className="text-xs text-muted-foreground font-body">
                      Selecione uma empresa para exportar (um administrador pode exportar consolidado pela API).
                    </p>
                  )}
                </CardContent>
              </Card>
=======
>>>>>>> 5521229533 (feat: retira a exportação de dados da tela e do servidor)
            </div>
          </TabsContent>
          {/* Retenção de logs */}
          <TabsContent value="retencao">
            <div className="space-y-4">
              <RetencaoLogsPanel />
              <RetencaoAuditoriaPanel />
            </div>
          </TabsContent>
          {/* Alertas de leitura em massa de dado pessoal */}
          <TabsContent value="alertas">
            <AlertasPiiPanel empresaId={empresaAtual?.id} />
          </TabsContent>
          {/* Trilha de acesso a PII (art. 37) */}
          <TabsContent value="trilha">
            <TrilhaAcessoPiiTab />
          </TabsContent>
        </Tabs>
      </PageLayout>
    </>
  );
}
