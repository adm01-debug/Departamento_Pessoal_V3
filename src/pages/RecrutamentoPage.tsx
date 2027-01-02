import { PageTitle } from '@/components/PageTitle';
import { PageLayout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { recrutamentoService } from '@/services/recrutamentoService';
import { useEmpresas } from '@/hooks';
import { usePiiMask } from '@/hooks/usePiiMask';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import {
  UserSearch,
  Plus,
  Filter,
  Mail,
  Phone,
  Search,
  X,
  Briefcase,
  Users,
  Pencil,
  Trash2,
  BarChart3,
  LayoutGrid,
  ListChecks,
} from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import {
  AnimatedDossieTabsList as AnimatedTabsList,
  AnimatedDossieTabsTrigger as AnimatedTabsTrigger,
} from '@/components/colaboradores/AnimatedDossieTabs';
import { MotionConfig } from 'framer-motion';
import { MOTION_REDUCED_MODE } from '@/lib/motionMode';
import { Spinner } from '@/components/ui/spinner';
import { useEffect, useMemo, useRef, useState, useId } from 'react';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EntradaPresenca } from '@/components/ui/entrada-cards';
import { AnalyticsRecrutamento } from '@/components/recrutamento/AnalyticsRecrutamento';
import { CandidatoDetalhesDialog } from '@/components/recrutamento/CandidatoDetalhesDialog';
import { CandidatosPainel } from '@/components/recrutamento/CandidatosPainel';
import { CandidatoFormDialog } from '@/components/recrutamento/CandidatoFormDialog';
import type { CandidatoFormValores } from '@/components/recrutamento/candidatoForm';
import { PipelineBoard } from '@/components/recrutamento/PipelineBoard';
import { VagasPainel } from '@/components/recrutamento/VagasPainel';
import { ETAPAS, filtrarCandidaturas, normalizarEtapa } from '@/components/recrutamento/pipelineEtapas';
import { OPCOES_TIPO_CONTRATO, type TipoContratoVaga } from '@/components/recrutamento/vagasComum';
import { NovaVagaDialog } from '@/components/recrutamento/NovaVagaDialog';
import { montarPayloadVaga, type RascunhoVaga } from '@/components/recrutamento/novaVagaRascunho';
import type { CandidaturaComRelacoes, VagaRow, CandidatoRow } from '@/types/recrutamento';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

const VAGA_FORM_VAZIO = {
  titulo: '',
  cargo: '',
  departamento: '',
  modalidade: '',
  tipoContrato: '',
  quantidade: '1',
  faixaMin: '',
  faixaMax: '',
  descricao: '',
  beneficios: '',
  requisitos: '',
};

const TIPO_CONTRATO_NAO_INFORMADO = 'nao-informado';

/** Campo numérico opcional: texto vazio vira `null`; inválido ou negativo também. */
function numeroOpcional(valor: string): number | null {
  const texto = valor.trim();
  if (!texto) return null;
  const numero = Number(texto);
  return Number.isFinite(numero) && numero >= 0 ? numero : null;
}

function textoOpcional(valor: string): string | null {
  return valor.trim() || null;
}

/** Prefill do formulário: aceita ids válidos e normaliza variações como “CLT”. */
function tipoContratoSalvo(valor: string | null | undefined): string {
  const texto = (valor ?? '').trim();
  if (!texto) return '';
  return OPCOES_TIPO_CONTRATO.find((opcao) => opcao.valor === texto.toLowerCase())?.valor ?? texto;
}

/** Abas do módulo, na ordem fixa da navegação (uma por ícone). */
const TABS_PIPELINE = [
  { value: 'pipeline', label: 'Pipeline', icone: LayoutGrid },
  { value: 'vagas', label: 'Vagas', icone: Briefcase },
  { value: 'candidatos', label: 'Candidatos', icone: Users },
  { value: 'processos', label: 'Processos', icone: ListChecks },
  { value: 'analytics', label: 'Analytics', icone: BarChart3 },
] as const;

export default function RecrutamentoPage() {
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const { empresaAtual } = useEmpresas();
  const pii = usePiiMask();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useAbaNaUrl('pipeline', [
    'pipeline',
    'vagas',
    'candidatos',
    'processos',
    'analytics',
  ]);
  const [selectedVagaId, setSelectedVagaId] = useState<string>('all');
  const [busca, setBusca] = useState('');
  const buscaRef = useRef<HTMLInputElement>(null);
  const [selectedCandidatura, setSelectedCandidatura] = useState<CandidaturaComRelacoes | null>(null);
  /**
   * `selectedCandidatura` guarda os dados do dossiê e `detalhesAbertos` manda no
   * `open` do diálogo: fechar não descarta os dados, então o conteúdo continua
   * na tela durante a animação de saída.
   */
  const [detalhesAbertos, setDetalhesAbertos] = useState(false);
  const [vagaDialogOpen, setVagaDialogOpen] = useState(false);
  const [vagaEditandoId, setVagaEditandoId] = useState<string | null>(null);
  const [vagaForm, setVagaForm] = useState(VAGA_FORM_VAZIO);
  const [vagaParaExcluir, setVagaParaExcluir] = useState<VagaRow | null>(null);
  const [candidatoParaVaga, setCandidatoParaVaga] = useState<CandidatoRow | null>(null);
  const [formCandidatoAberto, setFormCandidatoAberto] = useState(false);
  const [candidatoEditando, setCandidatoEditando] = useState<CandidatoRow | null>(null);
  const [candidatoParaExcluir, setCandidatoParaExcluir] = useState<CandidatoRow | null>(null);
  const [vagaDaCandidatura, setVagaDaCandidatura] = useState('');

  const {
    data: vagas = [],
    isLoading: loadVagas,
    isError: erroVagas,
    error: falhaVagas,
    refetch: recarregarVagas,
  } = useQuery({
    queryKey: ['vagas', empresaAtual?.id],
    queryFn: () => recrutamentoService.listarVagas(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  const {
    data: candidaturas = [],
    isLoading: loadCandidaturas,
    isError: erroCandidaturas,
    refetch: recarregarCandidaturas,
  } = useQuery({
    queryKey: ['candidaturas', empresaAtual?.id, selectedVagaId],
    queryFn: () =>
      recrutamentoService.listarCandidaturas(empresaAtual!.id, selectedVagaId === 'all' ? undefined : selectedVagaId),
    enabled: !!empresaAtual?.id,
  });

  const {
    data: candidatos = [],
    isLoading: loadCandidatos,
    error: falhaCandidatos,
  } = useQuery({
    queryKey: ['candidatos', empresaAtual?.id],
    queryFn: () => recrutamentoService.listarCandidatos(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  /**
   * Candidaturas SEM o filtro por vaga. O seletor do topo é o filtro do KANBAN
   * (só aparece na aba Pipeline); Vagas, Candidatos e Analytics são números de
   * TODO o processo — sem esta leitura separada, filtrar o Pipeline mudava os
   * KPIs das outras abas.
   */
  const {
    data: candidaturasTodas = [],
    isLoading: loadCandidaturasTodas,
    isError: erroCandidaturasTodas,
    error: falhaCandidaturasTodas,
    refetch: recarregarCandidaturasTodas,
  } = useQuery({
    queryKey: ['candidaturas-todas', empresaAtual?.id],
    queryFn: () => recrutamentoService.listarCandidaturas(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  // Atalho ⌘/Ctrl+K leva o foco à busca do pipeline (o mesmo hint do campo).
  useEffect(() => {
    const aoTeclar = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        buscaRef.current?.focus();
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, []);

  const updateEtapa = useMutation({
    mutationFn: ({ id, etapa }: { id: string; etapa: string }) =>
      recrutamentoService.atualizarCandidatura(id, { etapa }, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['candidaturas', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['candidaturas-todas', empresaAtual?.id] });
      toast.success('Etapa atualizada!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao atualizar etapa.')),
  });

  const quantidadeVaga = Number.parseInt(vagaForm.quantidade, 10);
  /**
   * `vagas.tipo_contrato` é texto livre no banco: um valor fora do enum entra
   * como opção extra, para editar uma vaga antiga nunca esconder o que está
   * gravado nem apagá-lo em silêncio.
   */
  const opcoesTipoContrato = useMemo(() => {
    const texto = vagaForm.tipoContrato.trim();
    const conhecido = OPCOES_TIPO_CONTRATO.some((opcao) => opcao.valor === texto);
    return texto && !conhecido
      ? [{ valor: texto, rotulo: `${texto} (valor atual)` }, ...OPCOES_TIPO_CONTRATO]
      : OPCOES_TIPO_CONTRATO;
  }, [vagaForm.tipoContrato]);
  const faixaMin = numeroOpcional(vagaForm.faixaMin);
  const faixaMax = numeroOpcional(vagaForm.faixaMax);
  const faixaInvalida = faixaMin !== null && faixaMax !== null && faixaMin > faixaMax;
  const numerosValidos =
    (vagaForm.faixaMin.trim() === '' || faixaMin !== null) && (vagaForm.faixaMax.trim() === '' || faixaMax !== null);
  const vagaFormValido =
    !!vagaForm.titulo.trim() &&
    Number.isInteger(quantidadeVaga) &&
    quantidadeVaga >= 1 &&
    numerosValidos &&
    !faixaInvalida;

  const abrirNovaVaga = () => {
    setVagaEditandoId(null);
    setVagaForm(VAGA_FORM_VAZIO);
    setVagaDialogOpen(true);
  };

  const abrirEdicaoVaga = (vaga: VagaRow) => {
    setVagaEditandoId(vaga.id);
    setVagaForm({
      titulo: vaga.titulo ?? '',
      cargo: vaga.cargo ?? '',
      departamento: vaga.departamento ?? '',
      modalidade: vaga.modalidade ?? '',
      tipoContrato: tipoContratoSalvo(vaga.tipo_contrato),
      quantidade: String(vaga.quantidade ?? 1),
      faixaMin: vaga.faixa_salarial_min != null ? String(vaga.faixa_salarial_min) : '',
      faixaMax: vaga.faixa_salarial_max != null ? String(vaga.faixa_salarial_max) : '',
      descricao: vaga.descricao ?? '',
      beneficios: vaga.beneficios_oferecidos ?? '',
      requisitos: vaga.requisitos ?? '',
    });
    setVagaDialogOpen(true);
  };

  const salvarVaga = useMutation({
    mutationFn: (status: 'aberta' | 'rascunho' = 'aberta') => {
      const dados = {
        titulo: vagaForm.titulo.trim(),
        cargo: textoOpcional(vagaForm.cargo),
        departamento: textoOpcional(vagaForm.departamento),
        modalidade: textoOpcional(vagaForm.modalidade),
        tipo_contrato: (vagaForm.tipoContrato || null) as TipoContratoVaga | null,
        quantidade: quantidadeVaga,
        faixa_salarial_min: faixaMin,
        faixa_salarial_max: faixaMax,
        descricao: textoOpcional(vagaForm.descricao),
        beneficios_oferecidos: textoOpcional(vagaForm.beneficios),
        requisitos: textoOpcional(vagaForm.requisitos),
      };
      return vagaEditandoId
        ? recrutamentoService.atualizarVaga(vagaEditandoId, dados, empresaAtual!.id)
        : recrutamentoService.criarVaga({ ...dados, empresa_id: empresaAtual!.id, status });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vagas', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['candidaturas', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['candidaturas-todas', empresaAtual?.id] });
      toast.success('Vaga atualizada!');
      setVagaDialogOpen(false);
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao salvar vaga.')),
  });

  /**
   * Assistente de 3 etapas ("Anunciar nova vaga"). Ele coleta mais do que o
   * formulário simples e `montarPayloadVaga` é a única tradução para o contrato
   * da tabela `vagas`. Publicar grava `status='aberta'`; salvar rascunho grava
   * `status='rascunho'` — os dois valores aceitos pelo CHECK do banco.
   */
  const vagaDoAssistente = useMutation({
    mutationFn: ({ rascunho, status }: { rascunho: RascunhoVaga; status: 'aberta' | 'rascunho' }) => {
      const payload = montarPayloadVaga(rascunho, { empresaId: empresaAtual!.id, status });
      return vagaEditandoId
        ? recrutamentoService.atualizarVaga(vagaEditandoId, { ...payload }, empresaAtual!.id)
        : recrutamentoService.criarVaga({ ...payload });
    },
    onSuccess: (_vaga, { status }) => {
      qc.invalidateQueries({ queryKey: ['vagas', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['candidaturas', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['candidaturas-todas', empresaAtual?.id] });
      toast.success(status === 'rascunho' ? 'Rascunho salvo!' : 'Vaga publicada!');
      setVagaDialogOpen(false);
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao salvar vaga.')),
  });

  /** Departamentos já usados pelas vagas da empresa (sugestão do assistente). */
  const departamentosDaEmpresa = useMemo(
    () =>
      Array.from(
        new Set(vagas.map((vaga) => (vaga.departamento ?? '').trim()).filter((departamento) => departamento.length > 0))
      ).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [vagas]
  );

  const excluirVaga = useMutation({
    mutationFn: (id: string) => recrutamentoService.excluirVaga(id, empresaAtual!.id),
    onSuccess: (_data, id) => {
      if (selectedVagaId === id) setSelectedVagaId('all');
      qc.invalidateQueries({ queryKey: ['vagas', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['candidaturas', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['candidaturas-todas', empresaAtual?.id] });
      toast.success('Vaga excluída!');
      setVagaParaExcluir(null);
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao excluir vaga.')),
  });

  const salvarCandidato = useMutation({
    mutationFn: (valores: CandidatoFormValores) =>
      candidatoEditando
        ? recrutamentoService.atualizarCandidato(candidatoEditando.id, { ...valores }, empresaAtual!.id)
        : recrutamentoService.criarCandidato({ ...valores, empresa_id: empresaAtual!.id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['candidatos', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['candidaturas', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['candidaturas-todas', empresaAtual?.id] });
      toast.success(candidatoEditando ? 'Candidato atualizado!' : 'Candidato cadastrado!');
      setFormCandidatoAberto(false);
      setCandidatoEditando(null);
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao salvar candidato.')),
  });

  const excluirCandidato = useMutation({
    mutationFn: (id: string) => recrutamentoService.excluirCandidato(id, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['candidatos', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['candidaturas', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['candidaturas-todas', empresaAtual?.id] });
      toast.success('Candidato excluído!');
      setCandidatoParaExcluir(null);
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao excluir candidato.')),
  });

  const adicionarAVaga = useMutation({
    mutationFn: ({ candidatoId, vagaId }: { candidatoId: string; vagaId: string }) =>
      recrutamentoService.criarCandidatura({
        candidato_id: candidatoId,
        vaga_id: vagaId,
        empresa_id: empresaAtual!.id,
        etapa: 'triagem',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['candidaturas', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['candidaturas-todas', empresaAtual?.id] });
      toast.success('Candidato adicionado à vaga!');
      setCandidatoParaVaga(null);
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao adicionar candidato.')),
  });

  /** Abre o dossiê do candidato (card do kanban e painel de processos). */
  const abrirDetalhes = (cand: CandidaturaComRelacoes) => {
    setSelectedCandidatura(cand);
    setDetalhesAbertos(true);
  };

  /**
   * Move a candidatura (menu do card E arrastar-e-soltar). Devolve `false`
   * quando a gravação falha, para o board desfazer o movimento otimista e
   * restaurar a coluna de origem.
   */
  const moverEtapa = async (id: string, etapa: string): Promise<boolean> => {
    try {
      await updateEtapa.mutateAsync({ id, etapa });
      if (selectedCandidatura?.id === id) {
        setSelectedCandidatura((atual) => (atual ? { ...atual, etapa } : atual));
      }
      return true;
    } catch {
      return false;
    }
  };

  /** "Avançar para Próxima Etapa" do dossiê do candidato. */
  const avancarEtapa = () => {
    const cand = selectedCandidatura;
    if (!cand) return;
    // `etapa` no banco usa `teste_tecnico`/`contratacao`: sem normalizar, o
    // findIndex devolvia -1 e "avançar" jogava o candidato de volta na Triagem.
    const atual = normalizarEtapa(cand.etapa || 'triagem');
    if (atual === 'outras') {
      toast.info('Este candidato está fora das etapas monitoradas — mova-o pelo pipeline antes de avançar.');
      return;
    }
    const proxima = ETAPAS[ETAPAS.findIndex((e) => e.id === atual) + 1];
    if (!proxima) {
      toast.info('Este candidato já está na última etapa do processo.');
      return;
    }
    updateEtapa.mutate({ id: cand.id, etapa: proxima.id });
    setSelectedCandidatura({ ...cand, etapa: proxima.id });
  };

  const isLoading = loadVagas || loadCandidaturas || loadCandidatos || loadCandidaturasTodas;
  const erroListas = erroVagas || erroCandidaturasTodas;
  const recarregarListas = () => {
    void recarregarVagas();
    void recarregarCandidaturasTodas();
  };

  /**
   * Analytics multiplica a MESMA base em funil, conversão, tempo de contratação
   * e taxa de aceitação: se qualquer uma das três leituras falhou, a aba recebe
   * a mensagem do erro em vez de apresentar zeros como realidade.
   */
  const falhaBaseAnalytics = falhaVagas ?? falhaCandidatos ?? falhaCandidaturasTodas;
  const erroAnalytics = falhaBaseAnalytics
    ? safeErrorMessage(falhaBaseAnalytics, 'Não foi possível carregar a base do recrutamento.')
    : null;

  /**
   * Kanban: respeita o filtro de vaga (query) + a busca do topo (client-side).
   * As habilidades vêm das vagas já carregadas — o join de `listarCandidaturas`
   * não traz `requisitos`, então o enriquecimento acontece aqui, sem nova consulta.
   */
  const candidaturasPipeline = useMemo(() => {
    const requisitosPorVaga = new Map(vagas.map((vaga: VagaRow) => [vaga.id, vaga.requisitos]));
    const enriquecidas = candidaturas.map((cand: CandidaturaComRelacoes) => ({
      ...cand,
      vaga: cand.vaga
        ? { ...cand.vaga, requisitos: requisitosPorVaga.get(cand.vaga_id) ?? cand.vaga.requisitos ?? null }
        : cand.vaga,
    }));
    return filtrarCandidaturas(enriquecidas, busca);
  }, [candidaturas, vagas, busca]);

  return (
    <MotionConfig reducedMotion={MOTION_REDUCED_MODE}>
      <PageTitle title="Recrutamento" description="Gestão de talentos e processos seletivos" />
      <PageLayout
        title="Recrutamento"
        description="Gestão de vagas, candidatos e pipeline"
        icon={<UserSearch className="h-5 w-5 text-primary-foreground" />}
        gradient="from-success to-info"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Dialog open={vagaDialogOpen && !!vagaEditandoId} onOpenChange={setVagaDialogOpen}>
              <DialogTrigger asChild>
                <Button className="rounded-xl shadow-lg" onClick={abrirNovaVaga}>
                  <Plus className="h-4 w-4 mr-2" />
                  Nova Vaga
                </Button>
              </DialogTrigger>
              <DialogContent size="md" className="max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{vagaEditandoId ? 'Editar Vaga' : 'Anunciar Nova Vaga'}</DialogTitle>
                </DialogHeader>
                <div className="grid grid-cols-2 gap-4 pt-4">
                  <div className="grid gap-1">
                    <Label htmlFor={`t-tulo-da-vaga-label-${uid}`}>Título da Vaga</Label>
                    <Input
                      placeholder="Ex: Desenvolvedor Senior"
                      value={vagaForm.titulo}
                      onChange={(e) => setVagaForm((f) => ({ ...f, titulo: e.target.value }))}
                      id={`t-tulo-da-vaga-label-${uid}`}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`cargo-label-${uid}`}>Cargo</Label>
                    <Input
                      placeholder="Ex: Desenvolvedor Full Stack"
                      value={vagaForm.cargo}
                      onChange={(e) => setVagaForm((f) => ({ ...f, cargo: e.target.value }))}
                      id={`cargo-label-${uid}`}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`departamento-label-${uid}`}>Departamento</Label>
                    <Input
                      placeholder="Ex: Tecnologia"
                      value={vagaForm.departamento}
                      onChange={(e) => setVagaForm((f) => ({ ...f, departamento: e.target.value }))}
                      id={`departamento-label-${uid}`}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`modalidade-label-${uid}`}>Modalidade</Label>
                    <Input
                      placeholder="Remoto, Híbrido, Presencial"
                      value={vagaForm.modalidade}
                      onChange={(e) => setVagaForm((f) => ({ ...f, modalidade: e.target.value }))}
                      id={`modalidade-label-${uid}`}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`tipo-de-contrato-label-${uid}`}>Tipo de contrato</Label>
                    <Select
                      value={vagaForm.tipoContrato || TIPO_CONTRATO_NAO_INFORMADO}
                      onValueChange={(valor) =>
                        setVagaForm((f) => ({
                          ...f,
                          tipoContrato: valor === TIPO_CONTRATO_NAO_INFORMADO ? '' : valor,
                        }))
                      }
                    >
                      <SelectTrigger id={`tipo-de-contrato-label-${uid}`}>
                        <SelectValue placeholder="Não informado" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={TIPO_CONTRATO_NAO_INFORMADO}>Não informado</SelectItem>
                        {opcoesTipoContrato.map((opcao) => (
                          <SelectItem key={opcao.valor} value={opcao.valor}>
                            {opcao.rotulo}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`quantidade-label-${uid}`}>Quantidade</Label>
                    <Input
                      type="number"
                      min={1}
                      value={vagaForm.quantidade}
                      onChange={(e) => setVagaForm((f) => ({ ...f, quantidade: e.target.value }))}
                      id={`quantidade-label-${uid}`}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`faixa-salarial-m-nima-r-label-${uid}`}>Faixa salarial — mínima (R$)</Label>
                    <Input
                      type="number"
                      min={0}
                      step={100}
                      placeholder="4500"
                      value={vagaForm.faixaMin}
                      onChange={(e) => setVagaForm((f) => ({ ...f, faixaMin: e.target.value }))}
                      id={`faixa-salarial-m-nima-r-label-${uid}`}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`faixa-salarial-m-xima-r-label-${uid}`}>Faixa salarial — máxima (R$)</Label>
                    <Input
                      type="number"
                      min={0}
                      step={100}
                      placeholder="6000"
                      value={vagaForm.faixaMax}
                      onChange={(e) => setVagaForm((f) => ({ ...f, faixaMax: e.target.value }))}
                      id={`faixa-salarial-m-xima-r-label-${uid}`}
                    />
                  </div>
                  {faixaInvalida ? (
                    <p className="col-span-2 text-xs text-destructive">
                      A faixa máxima deve ser maior ou igual à mínima.
                    </p>
                  ) : null}
                  <div className="grid gap-1 col-span-2">
                    <Label htmlFor={`descri-o-da-vaga-label-${uid}`}>Descrição da vaga</Label>
                    <Textarea
                      rows={3}
                      placeholder="Contexto da área, escopo da posição e o dia a dia de quem ocupar a vaga."
                      value={vagaForm.descricao}
                      onChange={(e) => setVagaForm((f) => ({ ...f, descricao: e.target.value }))}
                      id={`descri-o-da-vaga-label-${uid}`}
                    />
                  </div>
                  <div className="grid gap-1 col-span-2">
                    <Label htmlFor={`benef-cios-oferecidos-label-${uid}`}>Benefícios oferecidos</Label>
                    <Textarea
                      rows={2}
                      placeholder="Plano de saúde, vale-refeição, home office..."
                      value={vagaForm.beneficios}
                      onChange={(e) => setVagaForm((f) => ({ ...f, beneficios: e.target.value }))}
                      id={`benef-cios-oferecidos-label-${uid}`}
                    />
                  </div>
                  <div className="grid gap-1 col-span-2">
                    <Label htmlFor={`requisitos-separados-por-v-rgula-label-${uid}`}>
                      Requisitos (separados por vírgula)
                    </Label>
                    <Input
                      placeholder="React, TypeScript, Node.js..."
                      value={vagaForm.requisitos}
                      onChange={(e) => setVagaForm((f) => ({ ...f, requisitos: e.target.value }))}
                      id={`requisitos-separados-por-v-rgula-label-${uid}`}
                    />
                  </div>
                  <Button
                    className="col-span-2 mt-2"
                    disabled={!vagaFormValido || salvarVaga.isPending || !empresaAtual?.id}
                    onClick={() => salvarVaga.mutate('aberta')}
                  >
                    {salvarVaga.isPending ? 'Salvando...' : vagaEditandoId ? 'Salvar Alterações' : 'Publicar Vaga'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        }
      >
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="flex flex-col 2xl:flex-row justify-between items-start 2xl:items-center mb-6 gap-4">
            {/* Tablist PADRONIZADA com a de Admissões — é o mesmo par de
                componentes, portanto a mesma altura, o mesmo raio, o mesmo fundo
                de container (`bg-muted/50 rounded-xl p-1 border border-border`),
                o mesmo trigger transparente com `text-primary` no estado ativo e
                o MESMO indicador deslizante (`rounded-lg bg-background
                shadow-xs`). Quem pinta a aba ativa é o indicador, nunca o botão.

                O que NÃO existe mais aqui (era só desta área): a linha Lime de
                2px no topo do trigger ativo, o fundo esverdeado
                `data-[state=active]:bg-primary/10`, a sombra interna Lime, o
                container `bg-card/35 p-1.5` e o `grid-cols-2 sm:grid-cols-4`.

                Mesma leitura responsiva da referência: `flex-1` mantém o
                `min-width: auto`, então em telas estreitas a aba para no tamanho
                natural do conteúdo em vez de cortar o rótulo, e o
                `overflow-x-auto` do container assume com scroll. */}
            <div className="w-full min-w-0 md:w-auto md:shrink-0">
              <AnimatedTabsList
                value={activeTab}
                onValueChange={setActiveTab}
                listClassName="flex w-full items-stretch"
              >
                {TABS_PIPELINE.map((tab) => {
                  const Icone = tab.icone;
                  return (
                    <AnimatedTabsTrigger key={tab.value} value={tab.value} className="flex-1">
                      <Icone className="h-3.5 w-3.5" aria-hidden />
                      {tab.label}
                    </AnimatedTabsTrigger>
                  );
                })}
              </AnimatedTabsList>
            </div>

            {activeTab === 'pipeline' && (
              <div data-pipeline-toolbar className="flex w-full flex-col gap-2 md:w-auto 2xl:flex-row 2xl:items-center">
                <div className="relative min-w-0 md:flex-1 2xl:w-80 2xl:flex-none">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    ref={buscaRef}
                    value={busca}
                    onChange={(event) => setBusca(event.target.value)}
                    placeholder="Buscar candidatos por nome, vaga, habilidade..."
                    aria-label="Buscar candidatos"
                    className="h-9 rounded-xl pl-9 pr-20 text-xs"
                  />
                  {busca ? (
                    <button
                      type="button"
                      onClick={() => setBusca('')}
                      aria-label="Limpar busca"
                      className="absolute right-11 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                  <kbd className="pointer-events-none absolute right-2 top-1/2 hidden h-5 -translate-y-1/2 items-center rounded border border-border bg-muted/40 px-1.5 text-[9px] font-medium text-muted-foreground sm:flex">
                    ⌘K
                  </kbd>
                </div>

                <div className="flex items-center gap-2 md:w-auto 2xl:w-auto">
                  <Filter className="h-4 w-4 text-muted-foreground" aria-hidden />
                  <Select value={selectedVagaId} onValueChange={setSelectedVagaId}>
                    <SelectTrigger aria-label="Filtrar por vaga" className="rounded-xl">
                      <SelectValue placeholder="Filtrar por Vaga" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas as Vagas</SelectItem>
                      {vagas.map((v: VagaRow) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.titulo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>

          {/* Entrada em cascata das abas: `EntradaPresenca` dá o contexto de
              presença à subárvore sem renderizar DOM nem animar por conta
              própria — quem cascateia são os cards de cada aba. */}
          <EntradaPresenca>
            {isLoading ? (
              <div className="flex justify-center py-20">
                <Spinner size="lg" />
              </div>
            ) : erroListas ? (
              <EstadoErroConsulta
                titulo="Não foi possível carregar o recrutamento"
                descricao="As vagas e candidaturas não responderam."
                onTentarNovamente={recarregarListas}
              />
            ) : (
              <>
                {/* PIPELINE KANBAN */}
                <TabsContent value="pipeline" className="mt-0">
                  <PipelineBoard
                    candidaturas={candidaturasPipeline}
                    isActive={activeTab === 'pipeline'}
                    onAbrir={abrirDetalhes}
                    onMoverEtapa={moverEtapa}
                    erro={erroCandidaturas}
                    onTentarNovamente={() => void recarregarCandidaturas()}
                    onContatar={(cand) => {
                      // Abre o e-mail COMPLETO do candidato para quem clicar, sem checar papel;
                      // herdado da main — fechar isso é decisão do dono.
                      const email = cand.candidato?.email;
                      if (!email) {
                        toast.info('Este candidato não tem e-mail cadastrado.');
                        return;
                      }
                      window.location.href = `mailto:${email}`;
                    }}
                  />
                </TabsContent>

                {/* VAGAS */}
                <TabsContent value="vagas" className="mt-0">
                  <VagasPainel
                    vagas={vagas}
                    candidaturas={candidaturasTodas}
                    onGerenciar={(vaga) => {
                      setSelectedVagaId(vaga.id);
                      setActiveTab('pipeline');
                    }}
                    onVerAnalises={() => setActiveTab('analytics')}
                    onEditar={abrirEdicaoVaga}
                    onExcluir={(vaga) => setVagaParaExcluir(vaga)}
                    erro={erroVagas}
                    onTentarNovamente={() => void recarregarVagas()}
                  />
                </TabsContent>

                {/* CANDIDATOS */}
                <TabsContent value="candidatos" className="mt-0 space-y-3">
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      className="rounded-xl"
                      data-testid="novo-candidato"
                      onClick={() => {
                        setCandidatoEditando(null);
                        setFormCandidatoAberto(true);
                      }}
                    >
                      <Plus className="mr-1 h-4 w-4" aria-hidden />
                      Novo candidato
                    </Button>
                  </div>
                  <Card className="rounded-3xl overflow-hidden shadow-xs">
                    <CardContent className="p-0">
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-muted/30 border-b">
                              <th className="px-6 py-4 text-left font-bold text-[11px] uppercase tracking-wider text-muted-foreground">
                                Candidato
                              </th>
                              <th className="px-6 py-4 text-left font-bold text-[11px] uppercase tracking-wider text-muted-foreground">
                                Contato
                              </th>
                              <th className="px-6 py-4 text-left font-bold text-[11px] uppercase tracking-wider text-muted-foreground">
                                Experiência
                              </th>
                              <th className="px-6 py-4 text-left font-bold text-[11px] uppercase tracking-wider text-muted-foreground">
                                Pretensão
                              </th>
                              <th className="px-6 py-4 text-right font-bold text-[11px] uppercase tracking-wider text-muted-foreground">
                                Ações
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {candidatos.map((cand: CandidatoRow) => (
                              <tr key={cand.id} className="hover:bg-primary/[0.02] transition-colors group">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 rounded-xl bg-primary/5 flex items-center justify-center text-primary font-bold">
                                      {cand.nome?.charAt(0)}
                                    </div>
                                    <div>
                                      <p className="font-bold text-sm text-foreground">{cand.nome}</p>
                                      <p className="text-[10px] text-muted-foreground">{cand.origem || 'Website'}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex flex-col gap-0.5">
                                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                      <Mail className="h-3 w-3" /> {cand.email ? pii.email(cand.email) : ''}
                                    </span>
                                    {cand.telefone && (
                                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <Phone className="h-3 w-3" /> {pii.phone(cand.telefone)}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <Badge variant="secondary" className="rounded-lg font-medium">
                                    {cand.experiencia_anos} anos
                                  </Badge>
                                </td>
                                <td className="px-6 py-4 font-display font-bold text-success">
                                  {cand.pretensao_salarial
                                    ? `R$ ${cand.pretensao_salarial.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                    : 'N/D'}
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      aria-label="Adicionar"
                                      disabled={vagas.length === 0}
                                      onClick={() => {
                                        setVagaDaCandidatura('');
                                        setCandidatoParaVaga(cand);
                                      }}
                                      className="rounded-xl hover:bg-primary/10 text-primary opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100 transition-all"
                                    >
                                      <Plus className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      aria-label={`Editar ${cand.nome}`}
                                      data-testid={`editar-candidato-${cand.id}`}
                                      onClick={() => {
                                        setCandidatoEditando(cand);
                                        setFormCandidatoAberto(true);
                                      }}
                                      className="rounded-xl hover:bg-primary/10 text-primary opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100 transition-all"
                                    >
                                      <Pencil className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      aria-label={`Excluir ${cand.nome}`}
                                      data-testid={`excluir-candidato-${cand.id}`}
                                      onClick={() => setCandidatoParaExcluir(cand)}
                                      className="rounded-xl hover:bg-destructive/10 text-destructive opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100 transition-all"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                            {candidatos.length === 0 && (
                              <tr>
                                <td colSpan={5} className="p-0">
                                  <EmptyState className="py-12" title="Nenhum candidato neste processo" />
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* PROCESSOS — candidaturas em andamento (filtros, seleção e
                    paginação). A aba "Candidatos" continua sendo o CADASTRO:
                    candidato sem candidatura só aparece (e só é inscrito) lá. */}
                <TabsContent value="processos" className="mt-0">
                  <CandidatosPainel
                    candidaturas={candidaturasTodas}
                    vagas={vagas}
                    onVerPerfil={abrirDetalhes}
                    onMoverEtapa={moverEtapa}
                    erro={erroCandidaturasTodas}
                    onTentarNovamente={() => void recarregarCandidaturasTodas()}
                  />
                </TabsContent>

                {/* ANALYTICS */}
                <TabsContent value="analytics" className="mt-0">
                  <AnalyticsRecrutamento
                    candidaturas={candidaturasTodas}
                    vagas={vagas}
                    candidatos={candidatos}
                    carregando={loadVagas || loadCandidatos || loadCandidaturasTodas}
                    erro={erroAnalytics}
                  />
                </TabsContent>
              </>
            )}
          </EntradaPresenca>
        </Tabs>

        {/* Detalhes do Candidato — o componente concentra a apresentação (e a
            máscara de PII); a página continua dona dos dados, do fechamento e
            de `avancarEtapa`. */}
        <CandidatoDetalhesDialog
          open={detalhesAbertos}
          candidatura={selectedCandidatura}
          onClose={() => setDetalhesAbertos(false)}
          onAvancar={avancarEtapa}
        />

        {/* Anunciar nova vaga — assistente de 3 etapas (informações básicas,
            descrição/requisitos, revisão). Publicar e salvar rascunho passam
            pelo mesmo payload (`montarPayloadVaga`) do contrato da tabela. */}
        <NovaVagaDialog
          open={vagaDialogOpen && !vagaEditandoId}
          onOpenChange={(aberto) => {
            setVagaDialogOpen(aberto);
            if (!aberto) setVagaEditandoId(null);
          }}
          departamentos={departamentosDaEmpresa}
          salvando={vagaDoAssistente.isPending}
          onPublicar={(rascunho) => vagaDoAssistente.mutate({ rascunho, status: 'aberta' })}
          onSalvarRascunho={(rascunho) => vagaDoAssistente.mutate({ rascunho, status: 'rascunho' })}
        />

        {/* Cadastro e edição de candidato */}
        <CandidatoFormDialog
          aberto={formCandidatoAberto}
          candidato={candidatoEditando}
          salvando={salvarCandidato.isPending}
          onFechar={() => {
            setFormCandidatoAberto(false);
            setCandidatoEditando(null);
          }}
          onSalvar={(valores) => salvarCandidato.mutate(valores)}
        />

        {/* Confirmação de exclusão de candidato */}
        <AlertDialog
          open={!!candidatoParaExcluir}
          onOpenChange={(o) => {
            if (!o) setCandidatoParaExcluir(null);
          }}
        >
          <AlertDialogContent data-testid="confirmar-exclusao-candidato">
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir o candidato "{candidatoParaExcluir?.nome}"?</AlertDialogTitle>
              <AlertDialogDescription>
                As candidaturas e os currículos deste candidato também saem da lista. O RH pode restaurar em Registros
                excluídos. Pedido de exclusão feito pelo titular (LGPD) é registrado na tela LGPD para decisão.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={excluirCandidato.isPending}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                disabled={excluirCandidato.isPending}
                onClick={(e) => {
                  e.preventDefault();
                  if (candidatoParaExcluir) excluirCandidato.mutate(candidatoParaExcluir.id);
                }}
              >
                {excluirCandidato.isPending ? 'Excluindo...' : 'Excluir candidato'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Confirmação de exclusão de vaga */}
        <AlertDialog
          open={!!vagaParaExcluir}
          onOpenChange={(o) => {
            if (!o) setVagaParaExcluir(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir a vaga "{vagaParaExcluir?.titulo}"?</AlertDialogTitle>
              <AlertDialogDescription>
                As candidaturas vinculadas a esta vaga também serão excluídas. O RH pode restaurar em Registros
                excluídos.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={excluirVaga.isPending}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                disabled={excluirVaga.isPending}
                onClick={(e) => {
                  e.preventDefault();
                  if (vagaParaExcluir) excluirVaga.mutate(vagaParaExcluir.id);
                }}
              >
                {excluirVaga.isPending ? 'Excluindo...' : 'Excluir vaga'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Adicionar candidato a uma vaga */}
        <Dialog
          open={!!candidatoParaVaga}
          onOpenChange={(o) => {
            if (!o) setCandidatoParaVaga(null);
          }}
        >
          <DialogContent size="sm">
            <DialogHeader>
              <DialogTitle>Adicionar {candidatoParaVaga?.nome} a uma vaga</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 pt-2">
              <div className="grid gap-1">
                <Label htmlFor={`vaga-label-${uid}`}>Vaga</Label>
                <Select value={vagaDaCandidatura} onValueChange={setVagaDaCandidatura}>
                  <SelectTrigger className="rounded-xl" id={`vaga-label-${uid}`}>
                    <SelectValue placeholder="Selecione a vaga" />
                  </SelectTrigger>
                  <SelectContent>
                    {vagas.map((v: VagaRow) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.titulo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                disabled={!vagaDaCandidatura || adicionarAVaga.isPending || !empresaAtual?.id}
                onClick={() => {
                  if (candidatoParaVaga && vagaDaCandidatura)
                    adicionarAVaga.mutate({ candidatoId: candidatoParaVaga.id, vagaId: vagaDaCandidatura });
                }}
              >
                {adicionarAVaga.isPending ? 'Adicionando...' : 'Adicionar à Vaga'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </PageLayout>
    </MotionConfig>
  );
}
