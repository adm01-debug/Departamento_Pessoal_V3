import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createContext, useContext, type ReactNode } from 'react';

/**
 * Regras de negócio provadas pela TELA:
 *  1. executar rotina exige papel admin — sem admin o botão fica desabilitado
 *     e o motivo aparece escrito;
 *  2. toda execução pede confirmação dizendo em texto o que vai acontecer, e
 *     só executa depois do clique de confirmar;
 *  3. depois da execução a tela mostra quantas linhas foram afetadas;
 *  4. o expurgo nunca é automático: nada executa no carregamento da página;
 *  5. a trilha de auditoria é somente leitura — a tela não tem botão de
 *     editar, excluir, salvar nem formulário dentro das seções de trilha;
 *  6. dado bancário aparece mascarado e abrir a trilha é ato explícito;
 *  7. vazio na trilha bancária é explicado como esperado, não como falha.
 */

const {
  estadoRotinas,
  estadoObservabilidade,
  estadoTrilha,
  estadoBancario,
  estadoNinebox,
  executarRotinaMock,
  abrirMock,
} = vi.hoisted(() => ({
  estadoRotinas: { value: {} as Record<string, unknown> },
  estadoObservabilidade: { value: {} as Record<string, unknown> },
  estadoTrilha: { value: {} as Record<string, unknown> },
  estadoBancario: { value: {} as Record<string, unknown> },
  estadoNinebox: { value: {} as Record<string, unknown> },
  executarRotinaMock: vi.fn(),
  abrirMock: vi.fn(),
}));

vi.mock('@/hooks/useManutencaoRotinas', () => ({ useManutencaoRotinas: () => estadoRotinas.value }));
vi.mock('@/hooks/useObservabilidadeDp', () => ({ useObservabilidadeDp: () => estadoObservabilidade.value }));
vi.mock('@/hooks/useTrilhaAuditoriaUnificada', () => ({ useTrilhaAuditoriaUnificada: () => estadoTrilha.value }));
vi.mock('@/hooks/useAcessoBancarioAuditoria', () => ({ useAcessoBancarioAuditoria: () => estadoBancario.value }));
vi.mock('@/hooks/useNineboxHomologacao', () => ({ useNineboxHomologacao: () => estadoNinebox.value }));

// O Radix não abre portal neste setup de jsdom. Aqui o `open` precisa ser
// respeitado SÓ pelo conteúdo: o gatilho (botão "Executar agora") é filho do
// AlertDialog e tem de aparecer com o diálogo fechado — é ele que abre.
vi.mock('@/components/ui/alert-dialog', () => {
  const Ctx = createContext<{ aberto: boolean; onOpenChange?: (v: boolean) => void }>({ aberto: false });
  return {
    AlertDialog: ({
      open,
      onOpenChange,
      children,
    }: {
      open?: boolean;
      onOpenChange?: (v: boolean) => void;
      children?: ReactNode;
    }) => <Ctx.Provider value={{ aberto: !!open, onOpenChange }}>{children}</Ctx.Provider>,
    // `asChild` do Radix injeta o onClick no filho; aqui o clique sobe do botão
    // para este elemento e chama o mesmo `onOpenChange`.
    AlertDialogTrigger: ({ children }: { children?: ReactNode }) => {
      const { onOpenChange } = useContext(Ctx);
      return <span onClick={() => onOpenChange?.(true)}>{children}</span>;
    },
    AlertDialogContent: ({ children }: { children?: ReactNode }) => {
      const { aberto } = useContext(Ctx);
      return aberto ? <div role="alertdialog">{children}</div> : null;
    },
    AlertDialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    AlertDialogFooter: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    AlertDialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
    AlertDialogDescription: ({ children }: { children?: ReactNode }) => <p>{children}</p>,
    AlertDialogCancel: ({ children }: { children?: ReactNode }) => <button type="button">{children}</button>,
    AlertDialogAction: ({
      children,
      onClick,
      disabled,
    }: {
      children?: ReactNode;
      onClick?: (ev: { preventDefault: () => void }) => void;
      disabled?: boolean;
    }) => (
      <button type="button" disabled={disabled} onClick={() => onClick?.({ preventDefault: () => undefined })}>
        {children}
      </button>
    ),
  };
});

import AdminManutencaoObservabilidadePage from '../AdminManutencaoObservabilidadePage';
import { ROTINAS_MANUTENCAO, ERRO_EXECUTAR_EXIGE_ADMIN } from '@/schemas/manutencaoObservabilidade';

const LIMPEZA = ROTINAS_MANUTENCAO[0];
// A tela desenha o que o hook entregar; aqui, uma rotina que conta linhas.
const COM_CONTAGEM = {
  ...LIMPEZA,
  id: 'rotina_com_contagem' as typeof LIMPEZA.id,
  nome: 'Rotina com contagem',
  jobCron: 'rotina-com-contagem',
  expurgo: true,
  devolveContagem: true,
  unidade: 'linhas apagadas',
  textoConfirmacao: 'Vou apagar os registros de exemplo.',
};

function rotinasPadrao(sobrescrever: Record<string, unknown> = {}) {
  return {
    rotinas: [
      {
        definicao: COM_CONTAGEM,
        estado: {
          id: COM_CONTAGEM.id,
          job_cron: COM_CONTAGEM.jobCron,
          cron_ativo: true,
          cron_schedule: '15 7 * * *',
          cron_ultima_execucao: '2026-12-09T07:15:00Z',
          cron_ultimo_status: 'succeeded',
          cron_ultimo_erro: null,
          ultima_execucao_manual: { quando: '2026-12-08T18:00:00Z', por: 'admin-1', linhas_afetadas: 7 },
        },
      },
      {
        definicao: LIMPEZA,
        estado: {
          id: LIMPEZA.id,
          job_cron: LIMPEZA.jobCron,
          cron_ativo: true,
          cron_schedule: '0 7 * * *',
          cron_ultima_execucao: '2026-12-09T07:00:00Z',
          cron_ultimo_status: 'succeeded',
          cron_ultimo_erro: null,
          ultima_execucao_manual: null,
        },
      },
    ],
    acessoBancarioTotal: 0,
    nineboxTotal: 1,
    isLoading: false,
    isError: false,
    erro: null,
    refetch: vi.fn(),
    podeExecutar: true,
    motivoBloqueio: null,
    executarRotina: executarRotinaMock,
    rotinaEmExecucao: undefined,
    isExecutando: false,
    ultimoResultado: null,
    ...sobrescrever,
  };
}

function renderizar() {
  return render(
    <MemoryRouter>
      <AdminManutencaoObservabilidadePage />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  executarRotinaMock.mockResolvedValue(undefined);
  estadoRotinas.value = rotinasPadrao();
  estadoObservabilidade.value = {
    advisors: [
      { category: 'RLS_DISABLED', object_name: 'dp_nova', severity: 'HIGH', fix_sql: 'ALTER TABLE public.dp_nova ...' },
      { category: 'FUNCTION_NO_COMMENT', object_name: 'dp_run_retention', severity: 'LOW', fix_sql: 'COMMENT ...' },
    ],
    advisorsAltos: 1,
    gatilhoRls: {
      tabelasSemRls: 1,
      coerente: false,
      texto: '1 tabela(s) dp_* sem RLS: o gatilho não ligou RLS nelas.',
    },
    advisorsLoading: false,
    advisorsErro: null,
    queriesLentas: [
      {
        query_snippet: 'select * from colaboradores',
        calls: 10,
        avg_ms: 180.5,
        total_ms: 1805,
        stddev_ms: 1,
        rows: 3,
        cache_hit_pct: 92,
      },
    ],
    queriesLentasLoading: false,
    queriesLentasErro: null,
    refetch: vi.fn(),
  };
  estadoTrilha.value = {
    janela: { de: '2026-11-09', ate: '2026-12-09' },
    setJanela: vi.fn(),
    ator: '__todos__',
    setAtor: vi.fn(),
    tipoEvento: '__todos__',
    setTipoEvento: vi.fn(),
    limparFiltros: vi.fn(),
    problemaJanela: null,
    linhas: [
      {
        chave: 'auditoria:1:2026-12-01',
        source_table: 'auditoria',
        entidade: 'folha_pagamento',
        entidade_id: 'ent-00001111',
        acao: 'UPDATE',
        user_id: 'aaaaaaaa-bbbb',
        created_at: '2026-12-01T10:00:00Z',
      },
    ],
    totalNoPeriodo: 1,
    noTeto: false,
    atores: ['aaaaaaaa-bbbb'],
    tiposEvento: ['UPDATE'],
    isLoading: false,
    isError: false,
    erro: null,
    refetch: vi.fn(),
  };
  estadoBancario.value = {
    aberta: false,
    abrir: abrirMock,
    podeAbrir: true,
    linhas: [],
    isLoading: false,
    isError: false,
    erro: null,
    vazia: false,
    refetch: vi.fn(),
  };
  estadoNinebox.value = {
    permissoes: [
      {
        user_id: 'cccccccc-dddd',
        habilitado: true,
        criado_em: '2026-12-01T00:00:00Z',
        expira_em: '2026-12-31T00:00:00Z',
        vigente: true,
        vencida: false,
      },
    ],
    vigentes: 1,
    vencidas: 0,
    isLoading: false,
    isError: false,
    erro: null,
    refetch: vi.fn(),
  };
});

describe('AdminManutencaoObservabilidadePage — observabilidade', () => {
  it('mostra advisor com severidade e o que fazer', () => {
    renderizar();
    expect(screen.getByText('dp_nova')).toBeInTheDocument();
    expect(screen.getByText('Alta')).toBeInTheDocument();
    expect(screen.getByText(/Ligar RLS e criar policy por empresa/)).toBeInTheDocument();
  });

  it('o gatilho rls_auto_enable é apresentado pelo efeito, não como botão', () => {
    renderizar();
    const bloco = screen.getByTestId('gatilho-rls-auto-enable');
    expect(bloco).toHaveTextContent(/Não se executa/);
    expect(within(bloco).queryByRole('button')).toBeNull();
  });

  it('mostra as consultas lentas com média e cache', () => {
    renderizar();
    expect(screen.getByText('180.5 ms')).toBeInTheDocument();
    expect(screen.getByText('92%')).toBeInTheDocument();
  });
});

describe('AdminManutencaoObservabilidadePage — trilha somente leitura', () => {
  it('oferece filtro por período, ator e tipo de evento', () => {
    renderizar();
    expect(screen.getByLabelText('De')).toBeInTheDocument();
    expect(screen.getByLabelText('Até')).toBeInTheDocument();
    expect(screen.getByLabelText('Ator')).toBeInTheDocument();
    expect(screen.getByLabelText('Tipo de evento')).toBeInTheDocument();
  });

  it('não existe caminho de escrita na trilha: nenhum botão de editar, excluir ou salvar na página', () => {
    renderizar();
    const proibido = /excluir|apagar|remover|editar|alterar|salvar|gravar|novo registro|nova linha/i;
    for (const botao of screen.getAllByRole('button')) {
      expect(botao.textContent ?? '').not.toMatch(proibido);
    }
    // Trilha renderizada como tabela, sem formulário de edição em volta.
    expect(screen.getByTestId('trilha-unificada')).toBeInTheDocument();
    expect(document.querySelectorAll('form')).toHaveLength(0);
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('erro na trilha não é apresentado como ausência de eventos', () => {
    estadoTrilha.value = { ...estadoTrilha.value, isError: true, linhas: [], erro: 'permission denied' };
    renderizar();
    expect(screen.getByTestId('trilha-erro')).toBeInTheDocument();
    expect(screen.queryByText(/Nenhum evento no período/)).toBeNull();
  });
});

describe('AdminManutencaoObservabilidadePage — trilha de acesso bancário', () => {
  it('abrir a trilha é ato explícito e avisa que o acesso fica registrado', () => {
    renderizar();
    const botao = screen.getByTestId('abrir-trilha-bancaria');
    expect(botao).toHaveTextContent(/o acesso será registrado/i);
    fireEvent.click(botao);
    expect(abrirMock).toHaveBeenCalledTimes(1);
  });

  it('vazio é explicado como estado esperado', () => {
    estadoBancario.value = { ...estadoBancario.value, aberta: true, vazia: true };
    renderizar();
    expect(screen.getByText('Nenhum acesso a dado bancário registrado')).toBeInTheDocument();
    expect(screen.getByText(/Vazio aqui é o estado esperado/)).toBeInTheDocument();
  });

  it('mostra só o valor mascarado do registro e do IP', () => {
    estadoBancario.value = {
      ...estadoBancario.value,
      aberta: true,
      linhas: [
        {
          id: 'ab-1',
          action: 'VIEW_DECRYPTED',
          table_name: 'contas_bancarias',
          record_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
          campos: ['agencia', 'conta'],
          ip_address: '203.0.113.42',
          user_id: 'aaaaaaaa-bbbb-cccc',
          created_at: '2026-12-01T10:00:00Z',
          record_id_mascarado: '••••••••0ae7',
          ip_mascarado: '••••••••3.42',
          autor_mascarado: 'aaaaaaaa…',
        },
      ],
    };
    renderizar();
    const tabela = screen.getByTestId('trilha-bancaria');
    expect(tabela).toHaveTextContent('••••••••0ae7');
    expect(tabela).not.toHaveTextContent('7c9e6679-7425-40de-944b-e07fc1f90ae7');
    expect(tabela).not.toHaveTextContent('203.0.113.42');
  });
});

describe('AdminManutencaoObservabilidadePage — rotinas de manutenção', () => {
  it('cada rotina diz o que faz e quando rodou por último', () => {
    renderizar();
    const bloco = screen.getByTestId(`rotina-${COM_CONTAGEM.id}`);
    expect(bloco).toHaveTextContent(COM_CONTAGEM.oQueFaz);
    expect(bloco).toHaveTextContent(/Última execução automática/);
    expect(bloco).toHaveTextContent(COM_CONTAGEM.jobCron);
    expect(bloco).toHaveTextContent(/7 linhas apagadas/);
  });

  it('rotina sem execução manual não finge ter rodado por aqui', () => {
    renderizar();
    expect(screen.getByTestId(`rotina-${LIMPEZA.id}`)).toHaveTextContent('nunca executada por aqui');
  });

  it('nada executa ao carregar a página: o expurgo nunca é automático', () => {
    renderizar();
    expect(executarRotinaMock).not.toHaveBeenCalled();
  });

  it('pede confirmação dizendo em texto o que vai acontecer antes de executar', async () => {
    renderizar();
    const bloco = screen.getByTestId(`rotina-${COM_CONTAGEM.id}`);
    fireEvent.click(within(bloco).getByRole('button', { name: /Executar agora/i }));

    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent(COM_CONTAGEM.textoConfirmacao);
    expect(dialogo).toHaveTextContent(/apagar os registros/i);
    // Abrir a confirmação não executa nada.
    expect(executarRotinaMock).not.toHaveBeenCalled();

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Executar agora' }));
    await waitFor(() => expect(executarRotinaMock).toHaveBeenCalledWith(COM_CONTAGEM.id));
  });

  it('depois da execução mostra quantas linhas foram afetadas', () => {
    estadoRotinas.value = rotinasPadrao({
      ultimoResultado: {
        rotina: COM_CONTAGEM.id,
        linhasAfetadas: 42,
        mensagem: `${COM_CONTAGEM.nome}: executada. 42 linhas (${COM_CONTAGEM.unidade}).`,
        executadoEm: '2026-12-09T12:00:00Z',
      },
    });
    renderizar();
    expect(screen.getByTestId('resultado-execucao')).toHaveTextContent('42 linhas');
  });

  it('sem papel admin o botão fica travado e o motivo aparece escrito', () => {
    estadoRotinas.value = rotinasPadrao({ podeExecutar: false, motivoBloqueio: ERRO_EXECUTAR_EXIGE_ADMIN });
    renderizar();

    expect(screen.getByTestId('bloqueio-papel')).toHaveTextContent(ERRO_EXECUTAR_EXIGE_ADMIN);
    const bloco = screen.getByTestId(`rotina-${COM_CONTAGEM.id}`);
    expect(within(bloco).getByRole('button', { name: /Executar agora/i })).toBeDisabled();
  });
});
