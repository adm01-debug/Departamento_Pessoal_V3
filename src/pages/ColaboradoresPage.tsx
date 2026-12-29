import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { ColaboradorFilters } from '@/components/colaboradores/ColaboradorFilters';
import type { ActiveFilter } from '@/components/colaboradores/ColaboradorActiveFilterChips';
import { TableCell, TableRow } from '@/components/ui/table';
import { ColaboradorStatus } from '@/components/ui/status-badge';
import { Badge } from '@/components/ui/badge';
import { useVinculosResumo } from '@/hooks/useVinculos';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/ui/user-avatar';
import { Eye, Edit, Users, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useExcelExport } from '@/hooks/useExcelExport';
import { usePDFExport } from '@/hooks/usePDFExport';
import { useColaboradores } from '@/hooks/useColaboradores';
import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { usePiiMask } from '@/hooks/usePiiMask';
import { registrarAcessoPII } from '@/services/piiAccessLogService';
import { useEmpresas } from '@/hooks/useEmpresas';
import { colaboradorService } from '@/services/colaboradorService';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EntityPageContainer } from '@/components/layout/EntityPageContainer';
import { CadastrosPendentesCard } from '@/components/colaboradores/CadastrosPendentesCard';
import { ColaboradorKpiCards } from '@/components/colaboradores/ColaboradorKpiCards';
import { ColaboradorDirectoryGrid } from '@/components/colaboradores/ColaboradorDirectoryGrid';
import { ColaboradorTable, COLABORADOR_TABLE_COLUMNS } from '@/components/colaboradores/ColaboradorTable';
import { ColaboradorViewSwitcher, type ColaboradorViewMode } from '@/components/colaboradores/ColaboradorViewSwitcher';
import type { Colaborador } from '@/types/entities';
import { loggerService } from '@/services/loggerService';
import { SavedFiltersDropdown } from '@/components/filtros/SavedFiltersDropdown';
import { useSavedFilters } from '@/hooks/useSavedFilters';

export default function ColaboradoresPage() {
  const navigate = useNavigate();
  const { exportarExcel } = useExcelExport();
  const { exportarPDF } = usePDFExport();
  const { empresaAtual } = useEmpresas();
  const pii = usePiiMask();
  // Tabela segue sendo o padrão (é o que o RH já conhece); a grade de cartões
  // da `muri` entra como alternativa, não como substituta.
  const [viewMode, setViewMode] = useState<ColaboradorViewMode>('tabela');

  const {
    colaboradores,
    total,
    isLoading,
    isFetching,
    error,
    page,
    setPage,
    pageSize,
    search,
    setSearch,
    status,
    setStatus,
    departamento,
    setDepartamento,
    cargo,
    setCargo,
    refetch,
    summary,
    departamentosDisponiveis,
    cargosDisponiveis,
    excluir,
    isDeleting,
  } = useColaboradores();

  // Etapa 171: exclusão de cadastro só para admin — decisão explícita, porque
  // apagar registro é irreversível. RH/gestor continuam com o desligamento.
  const { isAdmin, hasRole } = useAuth();
  const [alvoExclusao, setAlvoExclusao] = useState<Colaborador | null>(null);

  // Histórico que bloqueia a exclusão, uma consulta por tabela para a página
  // inteira (ver colaboradorService.contarHistorico). `data` indefinido = ainda
  // conferindo, e o botão fica desabilitado até haver resposta.
  const idsDaPagina = colaboradores.map((c) => c.id);
  const { data: historicoPorId, isError: erroHistorico } = useQuery({
    queryKey: ['colaboradores', 'historico-exclusao', empresaAtual?.id, idsDaPagina],
    queryFn: () => colaboradorService.contarHistorico(idsDaPagina),
    enabled: isAdmin && idsDaPagina.length > 0,
    staleTime: 30_000,
  });

  // Uma consulta so para a pagina inteira (`.in('colaborador_id', ids)`), nao
  // uma por linha — ver vinculoService.contarPassagensPorColaboradores. Alimenta
  // o selo de recontratacao na tabela E na grade: a grade ja sabia desenhar o
  // selo, mas ninguem passava o dado, entao ele nunca aparecia.
  const { data: passagensPorId } = useVinculosResumo(colaboradores.map((c) => c.id));

  const handlePageChange = useCallback(
    (p: number) => {
      setPage(p);
    },
    [setPage]
  );

  // Reset page when search or filters change
  const handleSearchChange = useCallback(
    (val: string) => {
      setSearch(val);
      setPage(1);
    },
    [setSearch, setPage]
  );

  const handleStatusChange = useCallback(
    (val: string) => {
      setStatus(val);
      setPage(1);
    },
    [setStatus, setPage]
  );

  const handleDeptoChange = useCallback(
    (val: string) => {
      setDepartamento(val);
      setPage(1);
    },
    [setDepartamento, setPage]
  );

  const handleCargoChange = useCallback(
    (val: string) => {
      setCargo(val);
      setPage(1);
    },
    [setCargo, setPage]
  );

  // Limpa os 4 filtros de uma vez e volta para a primeira pagina (senao o
  // usuario cairia numa pagina que pode nao existir mais no conjunto sem filtro).
  const handleClearAllFilters = useCallback(() => {
    setSearch('');
    setStatus('all');
    setDepartamento('all');
    setCargo('all');
    setPage(1);
  }, [setSearch, setStatus, setDepartamento, setCargo, setPage]);

  // Filtros salvos (etapa 237). O hook e o dropdown existiam e foram apagados
  // por 784098567 ("Refactor project structure"); a tabela public.saved_filters
  // ficou viva e sem nenhuma tela. `filtroPadrao` e o unico com is_default no
  // par (usuario, 'colaboradores') — invariante garantido no banco por
  // trigger_single_default_filter e por ux_saved_filters_um_padrao_por_entidade.
  const { filtroPadrao } = useSavedFilters('colaboradores');
  const padraoJaAplicado = useRef(false);

  // Texto vindo do JSON do filtro salvo. `'all'` e `''` sao o jeito desta tela
  // dizer "sem filtro", entao e para eles que o valor ausente cai.
  const aplicarFiltroSalvo = useCallback(
    (filtros: Record<string, unknown>) => {
      const texto = (v: unknown, vazio: string) => (typeof v === 'string' && v !== '' ? v : vazio);
      setSearch(texto(filtros.search, ''));
      setStatus(texto(filtros.status, 'all'));
      setDepartamento(texto(filtros.departamento, 'all'));
      setCargo(texto(filtros.cargo, 'all'));
      setPage(1);
    },
    [setSearch, setStatus, setDepartamento, setCargo, setPage]
  );

  // Uma vez por montagem: se o usuario limpar os filtros depois, nao queremos
  // que o padrao volte sozinho e pareca que a tela ignorou o clique.
  useEffect(() => {
    if (padraoJaAplicado.current || !filtroPadrao) return;
    padraoJaAplicado.current = true;
    aplicarFiltroSalvo(filtroPadrao.filters);
  }, [filtroPadrao, aplicarFiltroSalvo]);

  const statusOptions = [
    { value: 'ativo', label: 'Ativos' },
    // 'inativo' NAO existe no enum `status_colaborador` (ativo, ferias,
    // afastado, desligado, pendente): a opcao filtrava por um valor que nenhuma
    // linha pode ter, e 'pendente' — que existe e o hook ja conta em `summary` —
    // nao tinha como ser filtrado. Correcao resgatada da branch `muri`.
    { value: 'pendente', label: 'Pendentes' },
    { value: 'desligado', label: 'Desligados' },
    // Só o RH recebe a situação real de quem está fora; para os demais o banco devolve 'ausente'.
    ...(isAdmin || hasRole('rh')
      ? [
          { value: 'ferias', label: 'Em Férias' },
          { value: 'afastado', label: 'Afastados' },
        ]
      : [{ value: 'ausente', label: 'Ausentes' }]),
  ];

  // Chips de filtro ativo (vem da `muri`). A busca por texto NAO vira chip: o
  // proprio campo ja tem como limpar, e o texto pode ser longo. 'all' significa
  // "sem filtro", entao nao gera chip.
  const activeFilterChips = [
    status !== 'all' && {
      key: 'status',
      label: statusOptions.find((o) => o.value === status)?.label ?? status,
      onRemove: () => handleStatusChange('all'),
    },
    departamento !== 'all' && {
      key: 'departamento',
      label: departamento,
      onRemove: () => handleDeptoChange('all'),
    },
    cargo !== 'all' && {
      key: 'cargo',
      label: cargo,
      onRemove: () => handleCargoChange('all'),
    },
  ].filter(Boolean) as ActiveFilter[];

  const handleExportExcel = async () => {
    if (!empresaAtual?.id) return;
    try {
      toast.info('Preparando exportação completa...', {
        description: 'Isso pode levar alguns segundos dependendo do tamanho da base.',
      });

      const { data } = await colaboradorService.listar({
        pageSize: 5000,
        filters: {
          empresaId: empresaAtual.id,
          status: status === 'all' ? undefined : status,
          departamento: departamento === 'all' ? undefined : departamento,
          cargo: cargo === 'all' ? undefined : cargo,
        },
        search: search || undefined,
      });

      if (!data.length) {
        toast.error('Nenhum dado encontrado para exportar');
        return;
      }

      void registrarAcessoPII('colaboradores', 'export', {
        empresaId: empresaAtual.id,
        registroCount: data.length,
      });
      // Sem papel de PII o export leva a mesma visão mascarada da tela.
      const linhas = data.map((r) => pii.deep(r) as Record<string, unknown>);
      exportarExcel('Relatório de Colaboradores', linhas, [
        'nome_completo',
        'cpf',
        'cargo',
        'departamento',
        'status',
        'data_admissao',
        'email',
      ]);
    } catch (err) {
      loggerService.error('Falha ao exportar dados', {}, err instanceof Error ? err : new Error(String(err)));
      toast.error('Falha ao exportar dados');
    }
  };

  const handleExportPDF = async () => {
    if (!empresaAtual?.id) return;
    try {
      toast.info('Preparando PDF...', {
        description: 'Gerando documento com os filtros atuais.',
      });

      const { data } = await colaboradorService.listar({
        pageSize: 1000,
        filters: {
          empresaId: empresaAtual.id,
          status: status === 'all' ? undefined : status,
          departamento: departamento === 'all' ? undefined : departamento,
          cargo: cargo === 'all' ? undefined : cargo,
        },
        search: search || undefined,
      });

      if (!data.length) {
        toast.error('Nenhum dado encontrado para exportar');
        return;
      }

      void registrarAcessoPII('colaboradores', 'export', {
        empresaId: empresaAtual.id,
        registroCount: data.length,
      });
      const linhas = data.map((r) => pii.deep(r) as Record<string, unknown>);
      exportarPDF('Relatório de Colaboradores', linhas, ['nome_completo', 'cpf', 'cargo', 'departamento', 'status']);
    } catch (err) {
      loggerService.error(
        'Falha ao exportar PDF',
        { empresaId: empresaAtual?.id },
        err instanceof Error ? err : new Error(String(err))
      );
      toast.error('Falha ao exportar PDF');
    }
  };

  return (
    <>
      <EntityPageContainer<Colaborador>
        pageTitle="Colaboradores"
        pageDescription="Gestão de colaboradores"
        title="Colaboradores"
        description={`Gestão analítica de ${total} talentos da organização`}
        icon={<Users className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-primary-glow"
        entityName="colaborador"
        items={colaboradores}
        total={total}
        isLoading={isLoading}
        isFetching={isFetching}
        error={error}
        page={page}
        pageSize={pageSize}
        search={search}
        onPageChange={handlePageChange}
        onSearchChange={handleSearchChange}
        onRefetch={refetch}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ColaboradorViewSwitcher value={viewMode} onChange={setViewMode} />

            <SavedFiltersDropdown
              entityType="colaboradores"
              currentFilters={{ search, status, departamento, cargo }}
              onApplyFilter={aplicarFiltroSalvo}
              className="rounded-xl px-4 shadow-xs bg-card/50"
            />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-9  rounded-xl gap-2 px-4 shadow-xs bg-card/50">
                  <Download className="h-4 w-4" />
                  <span>Exportar Dados</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-xl w-48">
                <DropdownMenuItem onClick={handleExportExcel} className="gap-2 cursor-pointer py-2.5">
                  <FileSpreadsheet className="h-4 w-4 text-success" />
                  Excel (.xlsx)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportPDF} className="gap-2 cursor-pointer py-2.5">
                  <FileText className="h-4 w-4 text-destructive" />
                  PDF (.pdf)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              onClick={() => navigate('/colaboradores/novo')}
              className="h-11 rounded-xl px-6 gap-2 bg-primary text-primary-foreground shadow-glow transition-all"
            >
              <Users className="h-4 w-4" />
              Novo Colaborador
            </Button>
          </div>
        }
        stats={
          <>
            {empresaAtual?.id && (isAdmin || hasRole('rh')) && (
              <CadastrosPendentesCard key={empresaAtual.id} empresaId={empresaAtual.id} />
            )}
            <ColaboradorKpiCards
              statusOptions={statusOptions}
              activeStatus={status}
              /* Mesmo comportamento do bloco inline anterior: clicar no KPI já
             ativo volta o filtro para "all". A decisão fica aqui porque é a
             página que é dona do estado do filtro. */
              onToggle={(statusKey) => setStatus(status === statusKey ? 'all' : statusKey)}
              summary={summary as Record<string, number> | null | undefined}
              isLoading={isLoading}
            />
          </>
        }
        customFilters={
          <ColaboradorFilters
            onSearchChange={handleSearchChange}
            onStatusChange={handleStatusChange}
            onDeptoChange={handleDeptoChange}
            onCargoChange={handleCargoChange}
            /* Opções vindas dos valores gravados em `colaboradores` (texto livre),
             não das tabelas mestre: ver colaboradorService.listarOpcoesFiltro.
             O componente espera {id, nome} — o próprio nome serve de id aqui. */
            departamentos={departamentosDisponiveis.map((nome) => ({ id: nome, nome }))}
            cargos={cargosDisponiveis.map((nome) => ({ id: nome, nome }))}
            currentFilters={{
              search,
              status,
              departamento,
              cargo,
            }}
            activeFilterChips={activeFilterChips}
            onClearAllFilters={handleClearAllFilters}
          />
        }
        /* Contagem de colunas do esqueleto de carregamento. A tabela que desenha
         de fato e a `ColaboradorTable`, entao as colunas vem dela — assim o
         esqueleto nunca fica com numero de colunas diferente do conteudo. */
        columns={COLABORADOR_TABLE_COLUMNS}
        /* As DUAS visoes entram por `renderBody`: a grade de cartoes e a tabela
         densa da `muri` (6 colunas, com Admissao e o selo de recontratacao).
         A tabela genérica do container nao e mais usada nesta pagina; o resto
         (paginacao, filtros, KPIs, estados de erro/vazio) segue igual. */
        renderBody={
          viewMode === 'diretorio' ? (
            <ColaboradorDirectoryGrid items={colaboradores} isFetching={isFetching} passagensPorId={passagensPorId} />
          ) : (
            <ColaboradorTable
              items={colaboradores}
              isFetching={isFetching}
              passagensPorId={passagensPorId}
              podeExcluir={isAdmin}
              // Falha fechada: consulta com erro esconde a ação em vez de liberar.
              historicoPorId={erroHistorico ? undefined : historicoPorId}
              excluindoId={isDeleting ? (alvoExclusao?.id ?? null) : null}
              onExcluir={setAlvoExclusao}
            />
          )
        }
      />
      {/* Confirmação única da Onda 1 — nome completo e CPF aparecem para não
          apagar o homônimo errado. A guarda de histórico já desabilitou o botão;
          isto aqui é a segunda barreira, na ação irreversível. */}
      <ConfirmDialog
        abertoExterno={alvoExclusao !== null}
        onAbertoExternoChange={(aberto) => {
          if (!aberto && !isDeleting) setAlvoExclusao(null);
        }}
        titulo={`Excluir o cadastro de ${alvoExclusao?.nome_completo ?? ''}?`}
        descricao={
          <>
            CPF {alvoExclusao?.cpf ? pii.cpf(alvoExclusao.cpf) : 'não informado'}. O cadastro é apagado definitivamente
            e não há como recuperar. Colaborador com histórico não aparece aqui — a saída dele é o desligamento.
          </>
        }
        pendente={isDeleting}
        onConfirm={async () => {
          if (!alvoExclusao || !empresaAtual?.id) return;
          try {
            // `excluir` do useGenericCrud já filtra por empresa_id e grava trilha.
            await excluir(alvoExclusao.id);
            setAlvoExclusao(null);
          } catch (err) {
            loggerService.error('Falha ao excluir colaborador', { id: alvoExclusao.id }, err as Error);
            toast.error('Não foi possível excluir o cadastro.');
          }
        }}
      />
    </>
  );
}
