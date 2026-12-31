import { PageTitle } from '@/components/PageTitle';
import { useCallback, useId, useMemo, useState } from 'react';
import { PageLayout } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CPFInput } from '@/components/ui/cpf-input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Calculator, Check, ChevronsUpDown, Download, History, Save, Shield, Loader2, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { aliquotaEfetiva, calcularRescisao, fmt, type RescisaoResult } from '@/utils/rescisaoCalc';
import { LABEL_ORIGEM_CALCULO, gerarPDFRescisao } from '@/utils/rescisaoPDF';
import { ResultadoRescisao } from '@/components/calculadoraRescisao/ResultadoRescisao';
import type { HistoricoCalculo } from '@/components/calculadoraRescisao/rescisaoView';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useEmpresas } from '@/hooks/useEmpresas';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDataAccessLog } from '@/hooks/useDataAccessLog';
import { registrarAcessoPII } from '@/services/piiAccessLogService';
import type { Json, Database } from '@/integrations/supabase/types';
import { validateTablePayload } from '@/schemas/validate';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { DecimoTerceiroPagoField } from '@/components/desligamentos/DecimoTerceiroPagoField';
import {
  pagoDaResposta,
  respostaDaFolha,
  useDecimoTerceiroRegistrado,
  type Resposta13,
} from '@/components/desligamentos/decimoTerceiroPago';

// O enum `tipo_desligamento` do banco usa nomes distintos dos tipos do motor
// (e não cobre culpa_reciproca — esse tipo fica só no histórico).
function mapTipoDesligamentoDB(tipo: string): Database['public']['Enums']['tipo_desligamento'] | null {
  switch (tipo) {
    case 'sem_justa_causa':
      return 'sem_justa_causa';
    case 'justa_causa':
      return 'justa_causa';
    case 'pedido_demissao':
      return 'pedido_demissao';
    case 'acordo_mutuo':
      return 'acordo';
    case 'termino_contrato':
      return 'fim_contrato';
    case 'falecimento':
      return 'falecimento';
    default:
      return null;
  }
}

/**
 * Contorno de foco do campo de busca do combobox, resgatado da PR #546
 * (muri), FormularioRescisao.tsx:183-209.
 *
 * O CommandInput do cmdk renderiza um wrapper [cmdk-input-wrapper] com a LUPA
 * e o input como IRMAOS. O anel de foco global do design system
 * (:focus-visible -> ring-2 ring-ring, em src/index.css) incide so no input,
 * entao a borda de foco COMECAVA DEPOIS da lupa: quem navega por teclado via o
 * realce cortado no meio do campo. Aqui o anel passa a envolver o conjunto.
 *
 * O ajuste fica NO CALL SITE, nao em ui/command.tsx, porque aquele componente e
 * compartilhado com outros comboboxes (Afastamentos) e mudar o global
 * arrastaria telas fora desta tarefa.
 *
 * Tres utilitarios, nao sete: a primeira versao desta constante adicionava
 * m-2, rounded-lg, border, border-border, px-3 e transition-colors, e
 * estourou o orcamento de CSS do repo em 1 KB (gate check-bundle-budget:
 * css_total_kb 351 > 350). Encolhida em vez de levantar o limite — levantar o
 * orcamento para caber acabamento visual e exatamente o que ele existe para
 * impedir. O que saiu era redundante ou cosmetico: o wrapper do cmdk JA tem
 * "flex items-center border-b px-3" (ui/command.tsx:45), e ring-inset dispensa
 * a margem porque desenha o anel POR DENTRO, sem ser cortado pelo Command
 * (que e overflow-hidden). ring-1/ring-inset/ring-primary ja sao usados pelo
 * Input do design system, entao nao criam CSS novo.
 */
const CAMPO_BUSCA_COLABORADOR =
  '[&_[cmdk-input-wrapper]:focus-within]:ring-1 ' +
  '[&_[cmdk-input-wrapper]:focus-within]:ring-inset ' +
  '[&_[cmdk-input-wrapper]:focus-within]:ring-primary';

export default function CalculadoraRescisaoPage() {
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const idCampo16 = useId();
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();
  const idCampo8 = useId();
  const idCampo9 = useId();
  const idCampo10 = useId();
  const idCampo11 = useId();
  const idCampo12 = useId();
  const idCampo13 = useId();
  const idCampo14 = useId();
  const idCampo15 = useId();

  const { user } = useAuth();
  const { empresaAtual } = useEmpresas();
  const [loadingColab, setLoadingColab] = useState(false);
  const [selectedColabId, setSelectedColabId] = useState<string | undefined>(undefined);
  const [seletorAberto, setSeletorAberto] = useState(false);
  /**
   * Confirmação de QUEM foi importado: foto, matrícula, cargo e departamento.
   * Antes, importar só preenchia os campos e o seletor passava a exibir o nome
   * — com homônimos não dava para saber se veio a pessoa certa, e a tela é de
   * rescisão. Não vem da lista do seletor (que carrega apenas nome, matrícula e
   * `cpf_last4`, para não jogar PII de toda a empresa no navegador): vem do
   * `select('*')` do próprio import, uma pessoa por vez, já coberto pelo
   * `useDataAccessLog` acima.
   */
  const [colabImportado, setColabImportado] = useState<{
    nome: string;
    cargo: string;
    departamento: string;
    matricula: string;
    fotoUrl: string | null;
  } | null>(null);

  useDataAccessLog('colaboradores', selectedColabId, empresaAtual?.id);

  const [form, setForm] = useState({
    nomeColaborador: '',
    cpf: '',
    cargo: '',
    salario: '',
    dataAdmissao: '',
    dataDesligamento: '',
    tipo: 'sem_justa_causa',
    avisoTrabalhado: false,
    feriasVencidas: false,
    saldoFGTS: '',
    diasAvisoNaoCumpridos: '',
    dataFimContrato: '',
    terminoIniciativa: 'empregador' as 'empregador' | 'empregado' | 'natural',
    indenizacaoArt480Prejuizo: '',
    dataPagamento: '',
    motivoDesligamento: '',
    observacoes: '',
  });
  const [result, setResult] = useState<RescisaoResult | null>(null);
  // Nulo = ninguém respondeu: vale o que a folha registrou para a pessoa importada.
  const [resposta13, setResposta13] = useState<Resposta13 | null>(null);
  const [saving, setSaving] = useState(false);
  const [calcServidor, setCalcServidor] = useState(false);
  // Qual motor produziu o `result` em cena. Os dois botões escrevem no mesmo
  // estado, e sem isto a tela e o TRCT não dizem de onde veio o número — uma
  // homologação feita com a regra "errada" não deixava rastro.
  const [origemCalculo, setOrigemCalculo] = useState<'local' | 'servidor' | null>(null);
  /**
   * Histórico da SESSÃO para a aba "Histórico" do painel de resultado (etapa
   * 309): um registro por cálculo disparado nesta tela. Não substitui nem
   * duplica `historico_rescisoes` — a gravação persistida continua sendo a do
   * botão "Salvar simulação". Entra sempre pela mesma função, para que os dois
   * motores (local e servidor) alimentem a aba do mesmo jeito.
   */
  const [historicoCalculos, setHistoricoCalculos] = useState<HistoricoCalculo[]>([]);
  const registrarCalculo = useCallback(
    (res: RescisaoResult) => {
      setResult(res);
      setHistoricoCalculos((p) => [
        ...p,
        {
          id: `${res.timestamp}-${p.length}`,
          timestamp: res.timestamp,
          nome: form.nomeColaborador || '—',
          tipo: form.tipo,
          totalLiquido: res.totalLiquido,
        },
      ]);
    },
    [form.nomeColaborador, form.tipo]
  );

  /**
   * Desfaz um import errado: limpa só o que o import preencheu e zera o
   * resultado em cena, pela mesma razão do `set` — mostrar o cálculo velho ao
   * lado de dados novos já causou homologação errada.
   */
  const limparColaboradorImportado = () => {
    setSelectedColabId(undefined);
    setResposta13(null);
    setResult(null);
    setOrigemCalculo(null);
    setForm((p) => ({ ...p, nomeColaborador: '', cpf: '', cargo: '', salario: '', dataAdmissao: '' }));
    setColabImportado(null);
  };

  const handleSelectColaborador = async (id: string) => {
    if (!id) return;
    setLoadingColab(true);
    try {
      const { data, error } = await supabase.from('colaboradores').select('*').eq('id', id).single();
      if (error) throw error;
      // O id entra DEPOIS da consulta dar certo, junto com os dados. Marcá-lo
      // antes deixava id e formulário apontando para pessoas diferentes quando
      // a consulta falhava: com dois homônimos, o desligamento ia para o id da
      // importação que falhou, carregando os dados da anterior.
      setSelectedColabId(id);
      setResposta13(null);
      setForm((p) => ({
        ...p,
        nomeColaborador: data.nome_completo,
        cpf: data.cpf || '',
        cargo: data.cargo || '',
        salario: data.salario_base?.toString() || '',
        dataAdmissao: data.data_admissao || '',
      }));
      setColabImportado({
        nome: data.nome_completo,
        cargo: data.cargo || '',
        departamento: data.departamento || '',
        matricula: data.matricula || '',
        fotoUrl: data.foto_url ?? null,
      });
      toast.success('Dados do colaborador importados!');
    } catch (err) {
      toast.error('Erro ao buscar colaborador');
    } finally {
      setLoadingColab(false);
    }
  };

  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores-select', empresaAtual?.id],
    queryFn: async () => {
      if (!empresaAtual?.id) return [];
      const { data, error } = await supabase
        .from('v_colaboradores_pii_projetada')
        // `cpf_last4` e não `cpf`: a busca precisa desambiguar homônimos, não
        // expor o CPF inteiro de toda a empresa no navegador. O log de acesso a
        // PII desta tela é por colaborador selecionado (useDataAccessLog acima),
        // então carregar a lista completa de CPFs seria leitura em massa sem
        // registro — a coluna `cpf_last4` existe no banco exatamente para isso.
        .select('id, nome_completo, matricula, cpf_last4')
        .eq('empresa_id', empresaAtual.id)
        .eq('status', 'ativo')
        .order('nome_completo');
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const colaboradorSelecionado = colaboradores.find((c) => c.id === selectedColabId);

  const queryClient = useQueryClient();

  /**
   * A tela GRAVAVA em `historico_rescisoes` (ver `salvarHistorico`) e NUNCA lia:
   * o botão "Salvar" mandava o cálculo para uma tabela que nenhuma tela exibia.
   * Fluxo pela metade (AGENTS.md, seção 3). Aqui ele fecha.
   */
  const {
    data: historico = [],
    isLoading: carregandoHistorico,
    isError: erroHistorico,
    refetch: recarregarHistorico,
  } = useQuery({
    queryKey: ['historico-rescisoes', empresaAtual?.id],
    queryFn: async () => {
      if (!empresaAtual?.id) return [];
      const { data, error } = await supabase
        .from('historico_rescisoes')
        .select('id, created_at, nome_colaborador, cargo, tipo_rescisao, data_desligamento, total_liquido')
        .eq('empresa_id', empresaAtual.id)
        .order('created_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      // Trilha LGPD: a lista traz nome e cargo de quem foi desligado.
      if ((data?.length ?? 0) > 0) {
        void registrarAcessoPII('historico_rescisoes', 'select', {
          empresaId: empresaAtual.id,
          registroCount: data?.length ?? 0,
        });
      }
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const anoSaida = /^\d{4}-/.test(form.dataDesligamento) ? Number(form.dataDesligamento.slice(0, 4)) : undefined;
  const registro13 = useDecimoTerceiroRegistrado(selectedColabId, empresaAtual?.id, anoSaida);
  const pago13 = useMemo(
    () => pagoDaResposta(resposta13 ?? respostaDaFolha(registro13.data)),
    [resposta13, registro13.data]
  );

  const validarForm = useCallback(() => {
    if (!form.salario || !form.dataAdmissao || !form.dataDesligamento) {
      toast.error('Preencha salário, data de admissão e desligamento');
      return false;
    }
    if (form.tipo === 'termino_contrato' && form.terminoIniciativa !== 'natural' && !form.dataFimContrato) {
      toast.error('Informe a data prevista de fim do contrato (arts. 479/480)');
      return false;
    }
    if (!pago13) {
      toast.error(`Informe quanto do 13º de ${anoSaida} já foi pago`);
      return false;
    }
    return true;
  }, [form, pago13, anoSaida]);

  const handleCalcServidor = async () => {
    if (!validarForm()) return;
    setCalcServidor(true);
    try {
      const result = await edgeFunctionsService.calcularRescisao({
        salario_base: Number(form.salario),
        data_admissao: form.dataAdmissao,
        data_desligamento: form.dataDesligamento,
        tipo_rescisao: form.tipo,
        aviso_previo: form.avisoTrabalhado ? 'trabalhado' : 'indenizado',
        saldo_fgts: Number(form.saldoFGTS || 0),
        ferias_vencidas: form.feriasVencidas,
        dependentes_irrf: 0,
        dias_aviso_nao_cumpridos: form.diasAvisoNaoCumpridos ? Number(form.diasAvisoNaoCumpridos) : undefined,
        data_fim_contrato: form.dataFimContrato || undefined,
        termino_iniciativa: form.tipo === 'termino_contrato' ? form.terminoIniciativa : undefined,
        data_pagamento: form.dataPagamento || undefined,
        indenizacao_art_480_prejuizo: form.indenizacaoArt480Prejuizo
          ? Number(form.indenizacaoArt480Prejuizo)
          : undefined,
        decimo_terceiro_pago: pago13!,
      });

      const data = result;
      if (data?.resultado) {
        registrarCalculo(data.resultado as RescisaoResult);
        setOrigemCalculo('servidor');
        toast.success('Rescisão calculada no servidor!');
      } else {
        toast.error('Servidor não retornou um resultado válido');
      }
    } catch (err) {
      toast.error(safeErrorMessage(err, 'Erro ao calcular rescisão.'));
    } finally {
      setCalcServidor(false);
    }
  };

  const handleCalc = useCallback(async () => {
    if (!validarForm()) return;

    // Etapa 111 do QA: sem tabela de INSS/IRRF homologada para o exercício do
    // desligamento o cálculo é bloqueado — antes o front usava a tabela do ano
    // vizinho e gravava imposto inventado. A tela avisa em vez de quebrar.
    let result: RescisaoResult;
    try {
      result = await calcularRescisao({
        salario: Number(form.salario),
        dataAdmissao: form.dataAdmissao,
        dataDesligamento: form.dataDesligamento,
        tipo: form.tipo,
        avisoTrabalhado: form.avisoTrabalhado,
        feriasVencidas: form.feriasVencidas,
        saldoFGTS: Number(form.saldoFGTS || 0),
        diasAvisoNaoCumpridos: form.diasAvisoNaoCumpridos ? Number(form.diasAvisoNaoCumpridos) : undefined,
        dataFimContrato: form.dataFimContrato || undefined,
        terminoIniciativa: form.tipo === 'termino_contrato' ? form.terminoIniciativa : undefined,
        dataPagamento: form.dataPagamento || undefined,
        indenizacaoArt480Prejuizo: form.indenizacaoArt480Prejuizo ? Number(form.indenizacaoArt480Prejuizo) : undefined,
        decimoTerceiroPago: pago13,
      });
    } catch (err) {
      toast.error(
        safeErrorMessage(err, 'Não foi possível calcular: falta a tabela oficial de INSS/IRRF da data do desligamento.')
      );
      return;
    }

    registrarCalculo(result);
    setOrigemCalculo('local');
    toast.success('Rescisão calculada com sucesso!');
  }, [form, validarForm, registrarCalculo, pago13]);

  const salvarHistorico = useCallback(async () => {
    if (!result || !user || !empresaAtual) return;
    setSaving(true);
    try {
      // 1. Save to History
      const { error: histError } = await supabase
        .from('historico_rescisoes')
        .insert(
          validateTablePayload(
            'historico_rescisoes',
            {
              empresa_id: empresaAtual.id,
              created_by: user.id,
              nome_colaborador: form.nomeColaborador || null,
              cpf: form.cpf || null,
              cargo: form.cargo || null,
              salario: Number(form.salario),
              data_admissao: form.dataAdmissao,
              data_desligamento: form.dataDesligamento,
              tipo_rescisao: form.tipo,
              aviso_trabalhado: form.avisoTrabalhado,
              ferias_vencidas: form.feriasVencidas,
              saldo_fgts: Number(form.saldoFGTS || 0),
              total_proventos: result.totalProventos,
              total_descontos: result.totalDescontos,
              total_liquido: result.totalLiquido,
              resultado: result as unknown as Json,
            },
            'CalculadoraRescisaoPage:historico_rescisoes'
          )
        )
        .select()
        .single();

      if (histError) throw histError;

      // 2. Integration with Desligamentos Table
      // Casar por NOME aqui registrava o desligamento na PESSOA ERRADA quando
      // existem homônimos: `find` devolve o primeiro da lista, não o que o RH
      // escolheu. Usa o id importado, e só cai no nome quando ele é único —
      // nunca adivinha entre homônimos.
      // O nome ainda tem de bater com o do colaborador importado: se o RH
      // importou alguém e depois EDITOU o campo de nome, o id em memória já não
      // corresponde a quem está na tela.
      const colabPorId =
        colaboradorSelecionado && colaboradorSelecionado.nome_completo === form.nomeColaborador
          ? colaboradorSelecionado
          : undefined;
      const homonimos = colaboradores.filter((c) => c.nome_completo === form.nomeColaborador);
      const colabDesl = colabPorId ?? (homonimos.length === 1 ? homonimos[0] : undefined);

      if (form.dataDesligamento && !colabDesl && homonimos.length > 1 && mapTipoDesligamentoDB(form.tipo)) {
        toast.info(
          `Há ${homonimos.length} colaboradores com este nome. Importe a pessoa pelo seletor para registrar o desligamento.`
        );
      }

      if (form.dataDesligamento && colabDesl && mapTipoDesligamentoDB(form.tipo)) {
        const { error: deslError } = await supabase.from('desligamentos').insert(
          validateTablePayload(
            'desligamentos',
            {
              empresa_id: empresaAtual.id,
              colaborador_id: colabDesl.id,
              data_desligamento: form.dataDesligamento,
              // Enum do banco tem nomes diferentes do motor
              // (acordo/fim_contrato); culpa_reciproca não tem equivalente
              // e não é persistida aqui.
              tipo: mapTipoDesligamentoDB(form.tipo)!,
              motivo: form.tipo.replace(/_/g, ' '),
              valor_liquido: result.totalLiquido,
              status: 'pendente',
              created_by: user.id,
            },
            'CalculadoraRescisaoPage:desligamentos'
          )
        );

        if (!deslError) {
          toast.success('Desligamento registrado no módulo de Pessoas!');
        }
      }

      // Sem isto o cálculo recém-salvo não aparece na lista abaixo até a tela
      // ser recarregada.
      void queryClient.invalidateQueries({ queryKey: ['historico-rescisoes', empresaAtual.id] });
      toast.success('Cálculo salvo no histórico!');
    } catch (err) {
      toast.error(safeErrorMessage(err, 'Erro ao salvar cálculo.'));
    } finally {
      setSaving(false);
    }
    // QA 158 (HK-18): sem `empresaAtual` e `queryClient` aqui, o callback do
    // render antigo gravava a rescisão na empresa anterior se o save caísse na
    // janela de troca de empresa. `useEmpresas` devolve `empresaAtual` do store
    // (referência estável enquanto a empresa não muda).
  }, [result, form, user, colaboradorSelecionado, colaboradores, empresaAtual, queryClient]);
  const set = (k: keyof typeof form, v: string | boolean) => {
    // Qualquer edição nos inputs invalida o resultado exibido — mostrar o
    // cálculo velho ao lado dos dados novos já causou homologação errada.
    setResult(null);
    setOrigemCalculo(null);
    // A resposta sobre o 13º vale para um ano só.
    if (k === 'dataDesligamento' && String(v).slice(0, 4) !== form.dataDesligamento.slice(0, 4)) setResposta13(null);
    setForm((p) => ({ ...p, [k]: v }));
  };

  return (
    <>
      <PageTitle title="Rescisão" description="Cálculo rescisório trabalhista" />
      <PageLayout
        title="Rescisão"
        description="Cálculo completo de verbas rescisórias com geração de TRCT"
        icon={<Calculator className="h-5 w-5 text-primary-foreground" />}
        gradient="from-warning to-destructive"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Form */}
          <Card className="rounded-2xl shadow-elevated">
            <CardHeader>
              <CardTitle className="text-heading font-display">Dados da Rescisão</CardTitle>
              <CardDescription className="font-body text-xs">
                Preencha os dados para calcular as verbas rescisórias
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label className="font-body text-xs" htmlFor={idCampo16}>
                  Importar Colaborador Ativo
                </Label>
                {/* Combobox com busca digitável, resgatado da PR #546
                    (FormularioRescisao.tsx:274-335). Com muitos ativos, o
                    `Select` simples obrigava a rolar a lista inteira. O `X`
                    desfaz um import errado, que antes não tinha como desfazer. */}
                <div className="flex items-center gap-2">
                  <Popover open={seletorAberto} onOpenChange={setSeletorAberto}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={seletorAberto}
                        disabled={loadingColab}
                        className="flex-1 justify-between rounded-xl font-body font-normal"
                        id={`importar-colaborador-ativo-${uid}`}
                      >
                        <span className="truncate">
                          {colaboradorSelecionado?.nome_completo ?? 'Selecione para preencher automaticamente'}
                        </span>
                        {loadingColab ? (
                          <Loader2 className="ml-2 h-4 w-4 shrink-0 animate-spin" />
                        ) : (
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                      <Command className={CAMPO_BUSCA_COLABORADOR}>
                        <CommandInput
                          placeholder="Buscar por nome, matrícula ou 4 últimos do CPF..."
                          className="focus-visible:ring-0"
                        />
                        <CommandList>
                          <CommandEmpty>Nenhum colaborador ativo encontrado.</CommandEmpty>
                          <CommandGroup>
                            {colaboradores.map((c) => (
                              <CommandItem
                                key={c.id}
                                // O `value` é o texto que o cmdk usa para filtrar. Com
                                // homônimos ("José Silva" duas vezes) o nome não
                                // desambigua, e errar a pessoa numa tela de rescisão
                                // gera homologação errada — então matrícula e os 4
                                // últimos dígitos do CPF também entram no filtro. Só no
                                // filtro: o CPF inteiro nunca é carregado.
                                value={[c.nome_completo, c.matricula ?? '', c.cpf_last4 ?? ''].join(' ')}
                                onSelect={() => {
                                  setSeletorAberto(false);
                                  void handleSelectColaborador(c.id);
                                }}
                              >
                                <Check
                                  className={`mr-2 h-4 w-4 ${c.id === selectedColabId ? 'opacity-100' : 'opacity-0'}`}
                                />
                                <span className="truncate">{c.nome_completo}</span>
                                {c.matricula && (
                                  <span className="ml-auto shrink-0 pl-2 text-caption text-muted-foreground">
                                    {c.matricula}
                                  </span>
                                )}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  {selectedColabId && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Remover colaborador importado"
                      onClick={limparColaboradorImportado}
                      className="rounded-xl"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                {colabImportado && (
                  <div
                    data-testid="cartao-colaborador-importado"
                    className="mt-2 flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2"
                  >
                    <Avatar className="w-9">
                      {colabImportado.fotoUrl && <AvatarImage src={colabImportado.fotoUrl} alt="" />}
                      <AvatarFallback className="text-caption font-body">
                        {colabImportado.nome
                          .split(' ')
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((p) => p[0]?.toUpperCase() ?? '')
                          .join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 leading-tight">
                      <p className="truncate font-body text-xs font-medium">{colabImportado.nome}</p>
                      <p className="truncate font-body text-caption text-muted-foreground">
                        {/* Campo ausente vira travessão: nada é inventado numa tela de rescisão. */}
                        {[
                          colabImportado.matricula || '—',
                          colabImportado.cargo || '—',
                          colabImportado.departamento || '—',
                        ].join(' · ')}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor={idCampo1} className="font-body text-xs">
                    Nome do Colaborador
                  </Label>
                  <Input
                    value={form.nomeColaborador}
                    onChange={(e) => set('nomeColaborador', e.target.value)}
                    className="rounded-xl"
                    placeholder="Nome completo"
                    id={idCampo1}
                  />
                </div>
                <div>
                  <Label htmlFor={idCampo2} className="font-body text-xs">
                    CPF
                  </Label>
                  <CPFInput value={form.cpf} onChange={(v) => set('cpf', v)} className="rounded-xl" id={idCampo2} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor={idCampo3} className="font-body text-xs">
                    Cargo
                  </Label>
                  <Input
                    value={form.cargo}
                    onChange={(e) => set('cargo', e.target.value)}
                    className="rounded-xl"
                    id={idCampo3}
                  />
                </div>
                <div>
                  <Label htmlFor={idCampo4} className="font-body text-xs">
                    Salário Base (R$)
                  </Label>
                  <CurrencyInput
                    value={form.salario ? Number(form.salario) : undefined}
                    onChange={(v) => set('salario', v ? String(v) : '')}
                    className="rounded-xl"
                    id={idCampo4}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor={idCampo5} className="font-body text-xs">
                    Data Admissão
                  </Label>
                  <Input
                    type="date"
                    aria-label="Data Admissão"
                    value={form.dataAdmissao}
                    onChange={(e) => set('dataAdmissao', e.target.value)}
                    className="rounded-xl"
                    id={idCampo5}
                  />
                </div>
                <div>
                  <Label htmlFor={idCampo6} className="font-body text-xs">
                    Data Desligamento
                  </Label>
                  <Input
                    type="date"
                    aria-label="Data Desligamento"
                    value={form.dataDesligamento}
                    onChange={(e) => set('dataDesligamento', e.target.value)}
                    className="rounded-xl"
                    id={idCampo6}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor={idCampo7} className="font-body text-xs">
                  Tipo de Rescisão
                </Label>
                <Select value={form.tipo} onValueChange={(v) => set('tipo', v)}>
                  <SelectTrigger className="rounded-xl" id={idCampo7}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sem_justa_causa">Sem Justa Causa</SelectItem>
                    <SelectItem value="justa_causa">Justa Causa</SelectItem>
                    <SelectItem value="pedido_demissao">Pedido de Demissão</SelectItem>
                    <SelectItem value="acordo_mutuo">Acordo Mútuo (Art. 484-A)</SelectItem>
                    <SelectItem value="culpa_reciproca">Culpa Recíproca</SelectItem>
                    <SelectItem value="termino_contrato">Término de Contrato a Prazo</SelectItem>
                    <SelectItem value="falecimento">Falecimento</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.tipo === 'termino_contrato' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor={idCampo8} className="font-body text-xs">
                      Fim previsto do contrato{form.terminoIniciativa !== 'natural' ? ' *' : ''}
                    </Label>
                    <Input
                      type="date"
                      value={form.dataFimContrato}
                      onChange={(e) => set('dataFimContrato', e.target.value)}
                      className="rounded-xl"
                      id={idCampo8}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo9} className="font-body text-xs">
                      Quem antecipou o término?
                    </Label>
                    <Select value={form.terminoIniciativa} onValueChange={(v) => set('terminoIniciativa', v)}>
                      <SelectTrigger className="rounded-xl" id={idCampo9}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="empregador">Empregador (Art. 479)</SelectItem>
                        <SelectItem value="empregado">Empregado (Art. 480)</SelectItem>
                        <SelectItem value="natural">Término natural (no prazo)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
              {form.tipo === 'termino_contrato' && form.terminoIniciativa === 'empregado' && (
                <div>
                  <Label htmlFor={idCampo10} className="font-body text-xs">
                    Perdas apuradas do empregador — Art. 480 (opcional)
                  </Label>
                  {/* Era `Input type="number"`, o único campo de dinheiro da tela
                      sem máscara: aceitava 1500 e 1500.00 sem formatar, enquanto
                      salário e os demais já usam CurrencyInput. */}
                  <CurrencyInput
                    value={form.indenizacaoArt480Prejuizo ? Number(form.indenizacaoArt480Prejuizo) : undefined}
                    onChange={(v) => set('indenizacaoArt480Prejuizo', v ? String(v) : '')}
                    className="rounded-xl"
                    placeholder="Em branco: teto legal (50% dos dias restantes)"
                    id={idCampo10}
                  />
                </div>
              )}
              {form.tipo === 'pedido_demissao' && !form.avisoTrabalhado && (
                <div>
                  <Label htmlFor={idCampo11} className="font-body text-xs">
                    Dias de aviso não cumpridos (Art. 487 §2º)
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    max={30}
                    value={form.diasAvisoNaoCumpridos}
                    onChange={(e) => set('diasAvisoNaoCumpridos', e.target.value)}
                    className="rounded-xl"
                    placeholder="30"
                    id={idCampo11}
                  />
                </div>
              )}
              <div>
                <Label htmlFor={idCampo12} className="font-body text-xs">
                  Data do pagamento das verbas (opcional)
                </Label>
                <Input
                  type="date"
                  value={form.dataPagamento}
                  onChange={(e) => set('dataPagamento', e.target.value)}
                  className="rounded-xl"
                  id={idCampo12}
                />
                <p className="text-caption text-muted-foreground font-body">
                  Após 10 dias corridos do desligamento aplica-se a multa do art. 477 §8º (1 salário).
                </p>
              </div>
              <div>
                <Label htmlFor={idCampo13} className="font-body text-xs">
                  Saldo FGTS (R$)
                </Label>
                <CurrencyInput
                  value={form.saldoFGTS ? Number(form.saldoFGTS) : undefined}
                  onChange={(v) => set('saldoFGTS', v ? String(v) : '')}
                  className="rounded-xl"
                  id={idCampo13}
                />
              </div>
              {anoSaida && (
                <DecimoTerceiroPagoField
                  ano={anoSaida}
                  empresaId={empresaAtual?.id}
                  colaboradorId={selectedColabId}
                  resposta={resposta13}
                  onResposta={(r) => {
                    setResult(null);
                    setOrigemCalculo(null);
                    setResposta13(r);
                  }}
                />
              )}
              <div className="flex items-center justify-between">
                <Label htmlFor={idCampo14} className="font-body text-xs">
                  Aviso prévio trabalhado?
                </Label>
                <Switch
                  checked={form.avisoTrabalhado}
                  onCheckedChange={(v) => set('avisoTrabalhado', v)}
                  id={idCampo14}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor={idCampo15} className="font-body text-xs">
                  Possui férias vencidas?
                </Label>
                <Switch
                  checked={form.feriasVencidas}
                  onCheckedChange={(v) => set('feriasVencidas', v)}
                  id={idCampo15}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button onClick={handleCalc} className="rounded-xl font-body">
                  <Calculator className="h-4 w-4 mr-2" />
                  Calcular Local
                </Button>
                <Button
                  onClick={handleCalcServidor}
                  disabled={calcServidor}
                  variant="outline"
                  className="rounded-xl font-body"
                >
                  {calcServidor ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Shield className="h-4 w-4 mr-2" />
                  )}
                  Calcular Servidor
                </Button>
              </div>
            </CardContent>
          </Card>

          {/**
           * Painel de resultado em abas (etapa 309): o bloco de leitura que a
           * página trazia em cartão único virou o ResultadoRescisao — KPI no
           * topo, abas Demonstrativo · Resumo · Base de cálculo · Histórico e
           * o estado de aguardo explicativo. Recebe o resultado PRONTO e os
           * handlers da própria página: não calcula nem grava nada, e a
           * procedência (momento + assinatura + origem do motor) continua
           * aparecendo no rodapé do painel.
           */}
          <ResultadoRescisao
            result={result}
            form={{ ...form, departamento: colabImportado?.departamento ?? '' }}
            mecanismo={origemCalculo === 'servidor' ? 'servidor' : 'local'}
            historico={historicoCalculos}
            saving={saving}
            onSalvar={salvarHistorico}
            onGerarPDF={() => {
              if (!result) return;
              gerarPDFRescisao(form, result, undefined, origemCalculo ?? undefined);
              // Trilha LGPD — o TRCT carrega dados rescisórios do colaborador.
              void registrarAcessoPII('rescisoes', 'export', {
                empresaId: empresaAtual?.id,
                registroId: selectedColabId ?? null,
              });
            }}
          />
        </div>

        {/* Histórico — a contraparte de leitura do botão "Salvar". */}
        <Card className="mt-6 rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-heading flex items-center gap-2 font-display">
              <History className="h-4 w-4 text-primary" />
              Últimos cálculos salvos
            </CardTitle>
            <CardDescription className="font-body">
              Os 10 mais recentes desta empresa. Cada linha é um clique no botão "Salvar" acima.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {carregandoHistorico ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : erroHistorico ? (
              <div className="p-4">
                <EstadoErroConsulta
                  variante="compacto"
                  titulo="Não foi possível carregar o histórico"
                  onTentarNovamente={() => void recarregarHistorico()}
                />
              </div>
            ) : historico.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-body text-muted-foreground">Nenhum cálculo salvo ainda.</p>
                <p className="mt-1 text-xs font-body text-muted-foreground">
                  Calcule uma rescisão e clique em "Salvar" para guardar aqui.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="px-4 py-3 text-left text-[10px] font-display font-semibold uppercase tracking-wider text-muted-foreground">
                        Colaborador
                      </th>
                      <th className="px-4 py-3 text-left text-[10px] font-display font-semibold uppercase tracking-wider text-muted-foreground">
                        Tipo
                      </th>
                      <th className="px-4 py-3 text-left text-[10px] font-display font-semibold uppercase tracking-wider text-muted-foreground">
                        Desligamento
                      </th>
                      <th className="px-4 py-3 text-right text-[10px] font-display font-semibold uppercase tracking-wider text-muted-foreground">
                        Líquido
                      </th>
                      <th className="px-4 py-3 text-left text-[10px] font-display font-semibold uppercase tracking-wider text-muted-foreground">
                        Salvo em
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {historico.map((h) => (
                      <tr key={h.id} className="border-b border-border">
                        <td className="px-4 py-3">
                          <p className="text-sm font-body font-medium">{h.nome_colaborador || '—'}</p>
                          <p className="text-caption font-body text-muted-foreground">{h.cargo || '—'}</p>
                        </td>
                        <td className="px-4 py-3 text-sm font-body text-muted-foreground">
                          {(h.tipo_rescisao || '—').replace(/_/g, ' ')}
                        </td>
                        <td className="px-4 py-3 text-sm font-body tabular-nums text-muted-foreground">
                          {h.data_desligamento
                            ? new Date(`${h.data_desligamento}T12:00:00`).toLocaleDateString('pt-BR')
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-body font-medium tabular-nums">
                          {typeof h.total_liquido === 'number' ? fmt(h.total_liquido) : '—'}
                        </td>
                        <td className="px-4 py-3 text-body text-numeric font-body tabular-nums text-muted-foreground">
                          {h.created_at ? new Date(h.created_at).toLocaleString('pt-BR') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </PageLayout>
    </>
  );
}
