import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const { estadoPapeis, estadoGateway, concederMock, revogarMock, reativarMock } = vi.hoisted(() => ({
  estadoPapeis: { value: {} as Record<string, unknown> },
  estadoGateway: { value: {} as Record<string, unknown> },
  concederMock: vi.fn(),
  revogarMock: vi.fn(),
  reativarMock: vi.fn(),
}));

vi.mock('@/hooks/useDpUserRoles', () => ({ useDpUserRoles: () => estadoPapeis.value }));
vi.mock('@/hooks/useMcpConfig', () => ({ useMcpConfig: () => estadoGateway.value }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// O Radix não abre portal neste setup de jsdom: o padrão do repo
// (GovernancaDadosPage) é renderizar o conteúdo direto, respeitando o `open`.
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open?: boolean; children?: ReactNode }) => (open ? <div>{children}</div> : null),
  DialogPortal: ({ children }: { children?: ReactNode }) => <>{children}</>,
  DialogTrigger: ({ children }: { children?: ReactNode }) => <>{children}</>,
  DialogContent: ({ children }: { children?: ReactNode }) => <div role="dialog">{children}</div>,
  DialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogFooter: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children?: ReactNode }) => <p>{children}</p>,
}));

vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ open, children }: { open?: boolean; children?: ReactNode }) => (open ? <div>{children}</div> : null),
  AlertDialogTrigger: ({ children }: { children?: ReactNode }) => <>{children}</>,
  AlertDialogContent: ({ children }: { children?: ReactNode }) => <div role="alertdialog">{children}</div>,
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
}));

import AdministracaoPapeisPage from '../AdministracaoPapeisPage';

/** Bearer de 64 chars no formato do `auth_path_token` medido no canônico. */
const SEGREDO = 'f3a9c1d7e5b84620a1c9d8e7f6b5a4938271605948372615f4e3d2c1b0a99887';

const ADMIN = {
  id: 'r-admin',
  user_id: 'u-admin',
  role: 'admin',
  granted_by: 'u-raiz',
  granted_at: '2026-12-01T10:00:00Z',
  expires_at: null,
  active: true,
  notes: 'Administrador inicial',
  vigente: true,
  vencido: false,
};

const RH = {
  ...ADMIN,
  id: 'r-rh',
  user_id: 'u-rh',
  role: 'rh',
  notes: null,
};

const AUDITORIA_REVOGADA = {
  ...ADMIN,
  id: 'r-aud',
  user_id: 'u-rh',
  role: 'auditoria',
  active: false,
  vigente: false,
  notes: '[2026-12-05] revogado por admin@promo.com',
};

function papeisPadrao(extra: Record<string, unknown> = {}) {
  return {
    atribuicoes: [ADMIN, RH, AUDITORIA_REVOGADA],
    usuarios: [
      { userId: 'u-admin', papeis: ['admin'], atribuicoes: [ADMIN], papeisLegados: ['admin'], euMesmo: true },
      {
        userId: 'u-rh',
        papeis: ['rh'],
        atribuicoes: [RH, AUDITORIA_REVOGADA],
        papeisLegados: ['rh'],
        euMesmo: false,
      },
    ],
    isLoading: false,
    isError: false,
    erro: null,
    erroUsuarios: null,
    refetch: vi.fn(),
    tabelaVazia: false,
    usuarioCorrente: 'u-admin',
    papeisDoUsuarioCorrente: ['admin'],
    temPapel: (papel: string) => papel === 'admin',
    ehAdmin: true,
    podeConceder: true,
    podeEscreverCatalogoLgpd: false,
    administradoresVigentes: ['u-admin'],
    conceder: concederMock,
    revogar: revogarMock,
    reativar: reativarMock,
    isSalvando: false,
    atribuicaoEmGravacao: undefined,
    ...extra,
  };
}

function gatewayPadrao(extra: Record<string, unknown> = {}) {
  return {
    itens: [],
    grupos: [
      {
        id: 'auth',
        rotulo: 'Autenticação do conector',
        itens: [
          {
            config_key: 'auth_path_token',
            description: 'Token do path do gateway',
            updated_at: '2026-12-09T10:00:00Z',
            sensivel: true,
            valor_definido: true,
            tamanho_valor: 64,
            config_val: null,
          },
          {
            config_key: 'auth_status',
            description: 'Status da autenticacao bearer',
            updated_at: '2026-12-09T10:00:00Z',
            sensivel: false,
            valor_definido: true,
            tamanho_valor: 18,
            config_val: 'PRONTO_PARA_ATIVAR',
          },
        ],
      },
    ],
    conexao: {
      estado: 'pronto_para_ativar',
      rotulo: 'Pronto para ativar',
      descricao: 'Estado declarado em auth_status: PRONTO_PARA_ATIVAR.',
      etapas: [
        { rotulo: 'Autenticação bearer', chave: 'auth_status', valor: 'PRONTO_PARA_ATIVAR' },
        { rotulo: 'Usuário do servidor MCP', chave: 'mcp_user_status', valor: 'CRIADO' },
        { rotulo: 'Cloudflare Access', chave: 'cf_access_status', valor: 'DOCUMENTADO' },
      ],
    },
    totalChaves: 39,
    chavesSensiveis: [{ config_key: 'auth_path_token' }, { config_key: 'auth_api_key' }],
    isLoading: false,
    isError: false,
    erro: null,
    refetch: vi.fn(),
    ...extra,
  };
}

function renderizar() {
  return render(
    <MemoryRouter>
      <AdministracaoPapeisPage />
    </MemoryRouter>
  );
}

describe('AdministracaoPapeisPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    estadoPapeis.value = papeisPadrao();
    estadoGateway.value = gatewayPadrao();
  });

  it('lista usuários com os papéis vigentes e o histórico de quem concedeu', () => {
    renderizar();

    expect(screen.getByText('u-admin (você)')).toBeInTheDocument();
    expect(screen.getAllByText('Administrador').length).toBeGreaterThan(0);
    expect(screen.getAllByText('u-raiz').length).toBe(3);
    expect(screen.getByText('Revogado')).toBeInTheDocument();
    expect(screen.getByText(/Administrador inicial/)).toBeInTheDocument();
  });

  it('avisa que ninguém vê governança quando a tabela de papéis está vazia', () => {
    estadoPapeis.value = papeisPadrao({ tabelaVazia: true, atribuicoes: [], usuarios: [] });
    renderizar();

    const aviso = screen.getByTestId('aviso-tabela-vazia');
    expect(aviso).toHaveTextContent('Nenhum papel atribuído: ninguém vê os dados de governança');
    expect(aviso).toHaveTextContent('dp_has_role()');
    expect(aviso).toHaveTextContent('20261209210000_dp_autorizacao_por_papel.sql');
  });

  it('em modo leitura não oferece conceder, revogar nem reativar', () => {
    estadoPapeis.value = papeisPadrao({ podeConceder: false, ehAdmin: false });
    renderizar();

    expect(screen.getByText(/conceder, revogar ou reativar papel exige o papel de administrador/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Conceder papel$/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Revogar RH de u-rh' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reativar Auditoria de u-rh' })).toBeDisabled();
  });

  it('declara a regra de quem concede e quem escreve no catálogo LGPD', () => {
    renderizar();

    expect(screen.getByText(/Conceder, revogar e reativar papel exige o papel/)).toBeInTheDocument();
    expect(
      screen.getByText(/Escrever no catálogo de dados pessoais \(LGPD\) é exclusivo do papel/)
    ).toBeInTheDocument();
    expect(screen.getByText(/Revogação é lógica/)).toBeInTheDocument();
  });

  it('marca o usuário que escreve o catálogo LGPD somente quando tem o papel dpo', () => {
    renderizar();
    expect(screen.queryByText('Escreve o catálogo LGPD')).not.toBeInTheDocument();

    estadoPapeis.value = papeisPadrao({
      usuarios: [
        { userId: 'u-dpo', papeis: ['dpo'], atribuicoes: [], papeisLegados: [], euMesmo: false },
        { userId: 'u-admin', papeis: ['admin'], atribuicoes: [ADMIN], papeisLegados: [], euMesmo: true },
      ],
    });
    renderizar();
    expect(screen.getByText('Escreve o catálogo LGPD')).toBeInTheDocument();
  });

  it('concede papel pelo formulário com usuário, papel e justificativa', async () => {
    concederMock.mockResolvedValue(undefined);
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: /^Conceder papel$/ }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.change(screen.getByLabelText('Identificador da conta do usuário'), { target: { value: 'u-novo' } });
    fireEvent.change(screen.getByLabelText('Justificativa'), { target: { value: 'Assume o RH da filial' } });
    fireEvent.click(
      Array.from(dialogo.querySelectorAll('button')).find((b) => b.textContent === 'Conceder papel') as HTMLElement
    );

    await waitFor(() => expect(concederMock).toHaveBeenCalledTimes(1));
    expect(concederMock).toHaveBeenCalledWith({
      userId: 'u-novo',
      papel: 'rh',
      expiresAt: null,
      notes: 'Assume o RH da filial',
    });
  });

  it('revoga pedindo confirmação e dizendo que a linha fica no histórico', async () => {
    revogarMock.mockResolvedValue(undefined);
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Revogar RH de u-rh' }));
    const confirmacao = screen.getByRole('alertdialog');
    expect(confirmacao).toHaveTextContent('A linha fica no histórico');
    fireEvent.click(screen.getByRole('button', { name: 'Revogar papel' }));

    await waitFor(() => expect(revogarMock).toHaveBeenCalledWith({ id: 'r-rh' }));
  });

  it('reativa papel revogado', async () => {
    reativarMock.mockResolvedValue(undefined);
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Reativar Auditoria de u-rh' }));
    await waitFor(() => expect(reativarMock).toHaveBeenCalledWith({ id: 'r-aud' }));
  });

  it('mostra erro de leitura em vez de lista vazia', () => {
    estadoPapeis.value = papeisPadrao({ isError: true, erro: 'Não foi possível carregar os papéis de acesso.' });
    renderizar();

    expect(screen.getAllByTestId('estado-erro-consulta').length).toBeGreaterThan(0);
  });

  it('gateway: chave sensível mostra só definido, tamanho e data — nunca o valor', async () => {
    const { container } = renderizar();
    await userEvent.click(screen.getByRole('tab', { name: 'Gateway MCP' }));

    expect(screen.getByText('auth_path_token')).toBeInTheDocument();
    expect(screen.getByText('definido')).toBeInTheDocument();
    expect(screen.getByText('64 caracteres')).toBeInTheDocument();
    expect(screen.getByText('valor não exibido')).toBeInTheDocument();
    // Nem no texto, nem em atributo de elemento: o HTML inteiro é verificado.
    expect(container.innerHTML).not.toContain(SEGREDO);
    expect(document.body.innerHTML).not.toContain(SEGREDO);
  });

  it('gateway: configuração comum aparece com valor, agrupada, com estado declarado da conexão', async () => {
    renderizar();
    await userEvent.click(screen.getByRole('tab', { name: 'Gateway MCP' }));

    expect(screen.getByText('Pronto para ativar')).toBeInTheDocument();
    expect(screen.getByText('Autenticação do conector')).toBeInTheDocument();
    expect(screen.getAllByText('PRONTO_PARA_ATIVAR').length).toBeGreaterThan(0);
    expect(screen.getByText('CRIADO')).toBeInTheDocument();
    expect(screen.getByText(/39 chaves de configuração, 2 são tratadas como segredo/)).toBeInTheDocument();
  });

  it('gateway: sem papel vigente, explica por que não há configuração visível', async () => {
    estadoGateway.value = gatewayPadrao({ grupos: [], totalChaves: 0, chavesSensiveis: [] });
    renderizar();
    await userEvent.click(screen.getByRole('tab', { name: 'Gateway MCP' }));

    expect(
      screen.getByText(/A leitura exige papel de administrador, RH ou auditoria vigente no subsistema dp_\*/)
    ).toBeInTheDocument();
  });
});
