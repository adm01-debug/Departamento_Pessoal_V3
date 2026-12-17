import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '@/test/queryWrapper';

const svc = vi.hoisted(() => ({
  getConfig: vi.fn(),
  saveConfig: vi.fn(),
  getRemessas: vi.fn(),
  getArquivoRemessa: vi.fn(),
  listar: vi.fn(),
  getLogs: vi.fn(),
  criar: vi.fn(),
  excluir: vi.fn(),
}));

vi.mock('@/services/integracaoService', () => ({
  cnabService: {
    getConfig: svc.getConfig,
    saveConfig: svc.saveConfig,
    getRemessas: svc.getRemessas,
    getArquivoRemessa: svc.getArquivoRemessa,
  },
  webhookService: { listar: svc.listar, getLogs: svc.getLogs, criar: svc.criar, excluir: svc.excluir },
}));

const wa = vi.hoisted(() => ({ getConfig: vi.fn(), saveConfig: vi.fn() }));
vi.mock('@/services/whatsappService', () => ({
  whatsappService: { getConfig: wa.getConfig, saveConfig: wa.saveConfig },
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const auth = vi.hoisted(() => ({ roles: ['rh'] as string[] }));
vi.mock('@/contexts', () => ({
  useAuth: () => ({
    isAdmin: auth.roles.includes('admin'),
    hasRole: (role: string) => auth.roles.includes(role),
  }),
}));

import { toast } from 'sonner';
import { CnabConfigPanel, WebhookConfigPanel, WhatsAppConfigPanel } from '../ConfigPanels';

beforeEach(() => {
  vi.clearAllMocks();
  auth.roles = ['rh'];
  svc.getRemessas.mockResolvedValue([]);
  svc.getLogs.mockResolvedValue([]);
  svc.saveConfig.mockResolvedValue(undefined);
  svc.criar.mockResolvedValue(undefined);
  svc.excluir.mockResolvedValue(undefined);
  wa.getConfig.mockResolvedValue(null);
  wa.saveConfig.mockResolvedValue(undefined);
});

describe('CnabConfigPanel', () => {
  it('Salvar Configurações grava os dados editados e invalida a configuração', async () => {
    svc.getConfig.mockResolvedValue({
      id: 'cfg-1',
      nome_empresa: 'ACME',
      banco_codigo: '341',
      agencia: '1234',
      conta: '5678',
      conta_digito: '9',
      codigo_empresa: null,
      convenio: 'CONV',
    });
    const user = userEvent.setup();
    const { wrapper, invalidateSpy } = createWrapper();
    render(<CnabConfigPanel />, { wrapper });

    await user.click(screen.getByRole('tab', { name: 'Configuração Bancária' }));
    const agencia = await screen.findByDisplayValue('1234');
    await user.clear(agencia);
    await user.type(agencia, '4321');
    await user.click(screen.getByRole('button', { name: 'Salvar Configurações' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Configuração bancária salva!'));
    expect(svc.saveConfig).toHaveBeenCalledWith('empresa-1', {
      id: 'cfg-1',
      nome_empresa: 'ACME',
      banco_codigo: '341',
      agencia: '4321',
      conta: '5678',
      conta_digito: '9',
      codigo_empresa: null,
      convenio: 'CONV',
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['cnab_config', 'empresa-1'] });
  });

  it('não salva sem os campos obrigatórios', async () => {
    svc.getConfig.mockResolvedValue(null);
    const user = userEvent.setup();
    const { wrapper } = createWrapper();
    render(<CnabConfigPanel />, { wrapper });

    await user.click(screen.getByRole('tab', { name: 'Configuração Bancária' }));
    await user.click(screen.getByRole('button', { name: 'Salvar Configurações' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(svc.saveConfig).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('Salvar Configurações fica desabilitado enquanto a config carrega', async () => {
    svc.getConfig.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    const { wrapper } = createWrapper();
    render(<CnabConfigPanel />, { wrapper });

    await user.click(screen.getByRole('tab', { name: 'Configuração Bancária' }));
    expect(screen.getByRole('button', { name: 'Salvar Configurações' })).toBeDisabled();
  });

  it('Salvar Configurações fica desabilitado se a config falhou ao carregar (evita duplicar)', async () => {
    svc.getConfig.mockRejectedValue(new Error('falhou'));
    const user = userEvent.setup();
    const { wrapper } = createWrapper();
    render(<CnabConfigPanel />, { wrapper });

    await user.click(screen.getByRole('tab', { name: 'Configuração Bancária' }));
    await waitFor(() => expect(svc.getConfig).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Salvar Configurações' })).toBeDisabled();
    expect(svc.saveConfig).not.toHaveBeenCalled();
  });

  it('Download busca o conteúdo da remessa só no clique e desabilita quando não há arquivo', async () => {
    svc.getConfig.mockResolvedValue(null);
    svc.getRemessas.mockResolvedValue([
      { id: 'rem-1', banco_codigo: '341', sequencial_arquivo: 7, status: 'enviado', created_at: null },
      { id: 'rem-2', banco_codigo: '341', sequencial_arquivo: 8, status: 'processando', created_at: null },
    ]);
    svc.getArquivoRemessa.mockImplementation(async (_empresaId: string, id: string) =>
      id === 'rem-1' ? 'LINHA1\r\nLINHA2' : null
    );
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:remessa');
    const revokeObjectURL = vi.fn();
    Object.assign(window.URL, { createObjectURL, revokeObjectURL });
    let baixado: string | undefined;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      baixado = this.download;
    });
    const user = userEvent.setup();
    const { wrapper } = createWrapper();
    render(<CnabConfigPanel />, { wrapper });

    const botoes = await screen.findAllByRole('button', { name: 'Download' });
    expect(svc.getArquivoRemessa).not.toHaveBeenCalled();
    await user.click(botoes[0]);

    await waitFor(() => expect(baixado).toBe('REMESSA_7.txt'));
    expect(svc.getArquivoRemessa).toHaveBeenCalledWith('empresa-1', 'rem-1');
    expect(await createObjectURL.mock.calls[0][0].text()).toBe('LINHA1\r\nLINHA2');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:remessa');

    expect(botoes[1]).toBeEnabled();
    await user.click(botoes[1]);
    await waitFor(() => expect(botoes[1]).toBeDisabled());
    expect(toast.error).toHaveBeenCalledWith('Arquivo de remessa ainda não disponível');
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(botoes[0]).toBeEnabled();
    clickSpy.mockRestore();
  });

  it('esconde o Download da remessa para quem não é RH nem admin', async () => {
    auth.roles = ['user'];
    svc.getConfig.mockResolvedValue(null);
    svc.getRemessas.mockResolvedValue([
      {
        id: 'rem-1',
        banco_codigo: '341',
        sequencial_arquivo: 7,
        status: 'enviado',
        created_at: null,
      },
    ]);
    const { wrapper } = createWrapper();
    render(<CnabConfigPanel />, { wrapper });

    expect(await screen.findByText('REMESSA_7.txt')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Download' })).not.toBeInTheDocument();
  });

  it('admin vê o Download da remessa', async () => {
    auth.roles = ['admin'];
    svc.getConfig.mockResolvedValue(null);
    svc.getRemessas.mockResolvedValue([
      {
        id: 'rem-1',
        banco_codigo: '341',
        sequencial_arquivo: 7,
        status: 'enviado',
        created_at: null,
      },
    ]);
    const { wrapper } = createWrapper();
    render(<CnabConfigPanel />, { wrapper });

    expect(await screen.findByRole('button', { name: 'Download' })).toBeEnabled();
  });
});

describe('WebhookConfigPanel', () => {
  it('Novo Webhook abre o formulário e cria o webhook da empresa', async () => {
    svc.listar.mockResolvedValue([]);
    svc.criar.mockResolvedValue(undefined);
    const user = userEvent.setup();
    const { wrapper } = createWrapper();
    render(<WebhookConfigPanel />, { wrapper });

    await user.click(screen.getByRole('button', { name: /Novo Webhook/ }));
    await user.type(screen.getByLabelText(/URL de destino/), 'https://hooks.test/rh');
    await user.type(screen.getByLabelText(/Eventos/), 'colaborador.criado');
    await user.click(screen.getByRole('button', { name: 'Criar Webhook' }));

    await waitFor(() =>
      expect(svc.criar).toHaveBeenCalledWith(
        'empresa-1',
        expect.objectContaining({
          url: 'https://hooks.test/rh',
          eventos: ['colaborador.criado'],
          ativo: true,
        })
      )
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Webhook criado.'));
  });

  it('Novo Webhook sem eventos assina todos (curinga *)', async () => {
    svc.listar.mockResolvedValue([]);
    svc.criar.mockResolvedValue(undefined);
    const user = userEvent.setup();
    const { wrapper } = createWrapper();
    render(<WebhookConfigPanel />, { wrapper });

    await user.click(screen.getByRole('button', { name: /Novo Webhook/ }));
    await user.type(screen.getByLabelText(/URL de destino/), 'https://hooks.test/rh');
    await user.click(screen.getByRole('button', { name: 'Criar Webhook' }));

    await waitFor(() =>
      expect(svc.criar).toHaveBeenCalledWith('empresa-1', expect.objectContaining({ eventos: ['*'] }))
    );
  });

  it('Remover pede confirmação e exclui o webhook da empresa', async () => {
    svc.listar.mockResolvedValue([{ id: 'w1', url: 'https://hooks.test/rh', eventos: ['colaborador.criado'] }]);
    const user = userEvent.setup();
    const { wrapper } = createWrapper();
    render(<WebhookConfigPanel />, { wrapper });

    await user.click(await screen.findByRole('button', { name: 'Remover' }));
    expect(screen.getByText('Remover webhook?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remover' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Webhook removido.'));
    expect(svc.excluir).toHaveBeenCalledWith('empresa-1', 'w1');
  });
});

// A policy whatsapp_config_admin_rh (migration 20261118223000) corta leitura e
// escrita da api_key da Evolution API para quem não é admin/rh. A rota
// /integracoes não passa por AdminRoute (App.tsx:487), então sem o gate na
// tela um colaborador abriria o formulário vazio e tomaria erro mudo ao salvar.
describe('WhatsAppConfigPanel', () => {
  it('colaborador vê o aviso de restrição e não busca a configuração', () => {
    auth.roles = ['colaborador'];
    const { wrapper } = createWrapper();
    render(<WhatsAppConfigPanel />, { wrapper });

    expect(screen.getByTestId('whatsapp-sem-permissao')).toBeInTheDocument();
    expect(screen.queryByText('API Key')).not.toBeInTheDocument();
    expect(wa.getConfig).not.toHaveBeenCalled();
  });

  it('RH vê o formulário e a configuração é buscada', async () => {
    auth.roles = ['rh'];
    const { wrapper } = createWrapper();
    render(<WhatsAppConfigPanel />, { wrapper });

    expect(await screen.findByText('API Key')).toBeInTheDocument();
    expect(screen.queryByTestId('whatsapp-sem-permissao')).not.toBeInTheDocument();
    await waitFor(() => expect(wa.getConfig).toHaveBeenCalledWith('empresa-1'));
  });

  it('admin sem papel rh também gerencia', async () => {
    auth.roles = ['admin'];
    const { wrapper } = createWrapper();
    render(<WhatsAppConfigPanel />, { wrapper });

    expect(await screen.findByText('API Key')).toBeInTheDocument();
  });

  // Regressão: o estado inicial era montado com `useState(() => ...)`, que roda
  // no commit da montagem — antes de a query resolver. A tela abria vazia,
  // `salvar` enviava a config padrão (`api_key: ''`) e o upsert apagava a
  // chave da Evolution API gravada.
  it('preenche o formulário com a config que chega da query depois da montagem', async () => {
    let resolver: (v: unknown) => void = () => {};
    wa.getConfig.mockReturnValue(
      new Promise((r) => {
        resolver = r;
      })
    );
    const { wrapper } = createWrapper();
    render(<WhatsAppConfigPanel />, { wrapper });

    resolver({
      empresa_id: 'empresa-1',
      instancia_url: 'https://evo.test',
      instancia_nome: 'rh',
      chave_configurada: true,
    });

    expect(await screen.findByDisplayValue('https://evo.test')).toBeInTheDocument();
    expect(screen.getByDisplayValue('rh')).toBeInTheDocument();
  });

  it('salvar sem digitar api_key não manda o campo no upsert', async () => {
    wa.getConfig.mockResolvedValue({
      empresa_id: 'empresa-1',
      instancia_url: 'https://evo.test',
      instancia_nome: 'rh',
      chave_configurada: true,
      notificar_ponto: true,
    });
    const user = userEvent.setup();
    const { wrapper } = createWrapper();
    render(<WhatsAppConfigPanel />, { wrapper });

    await screen.findByDisplayValue('https://evo.test');
    // QA-042: a chave nem chega ao componente — só o sinal "existe chave".
    expect(screen.getByRole('button', { name: 'Substituir chave' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Salvar e Ativar Integração/ }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Configuração de WhatsApp salva!'));
    const payload = wa.saveConfig.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).not.toHaveProperty('api_key');
    expect(payload.empresa_id).toBe('empresa-1');
    expect(payload.instancia_url).toBe('https://evo.test');
  });

  it('Substituir chave libera o campo e a nova api_key é enviada', async () => {
    wa.getConfig.mockResolvedValue({ empresa_id: 'empresa-1', chave_configurada: true });
    const user = userEvent.setup();
    const { wrapper } = createWrapper();
    render(<WhatsAppConfigPanel />, { wrapper });

    await user.click(await screen.findByRole('button', { name: 'Substituir chave' }));
    const campo = screen.getByLabelText('API Key');
    await user.clear(campo);
    await user.type(campo, 'chave-nova');
    await user.click(screen.getByRole('button', { name: /Salvar e Ativar Integração/ }));

    await waitFor(() => expect(wa.saveConfig).toHaveBeenCalled());
    expect(wa.saveConfig.mock.calls[0][0]).toMatchObject({ api_key: 'chave-nova' });
  });

  it('canal de mensagem: lê do banco e devolve no salvar (Zapp com WhatsApp pessoal liberado)', async () => {
    wa.getConfig.mockResolvedValue({
      empresa_id: 'empresa-1',
      instancia_url: 'https://evo.test',
      instancia_nome: 'rh',
      chave_configurada: true,
      canal_mensagem: 'zapp',
      permitir_whatsapp_pessoal: false,
    });
    const user = userEvent.setup();
    const { wrapper } = createWrapper();
    render(<WhatsAppConfigPanel />, { wrapper });

    const select = (await screen.findByLabelText('Canal')) as HTMLSelectElement;
    // o efeito que copia a config da query roda num tick depois da montagem
    await waitFor(() => expect(select.value).toBe('zapp'));
    expect(screen.getByLabelText('Permitir WhatsApp pessoal como reserva').getAttribute('aria-checked')).toBe('false');

    await user.click(screen.getByRole('button', { name: /Salvar e Ativar Integração/ }));
    await waitFor(() => expect(wa.saveConfig).toHaveBeenCalled());
    expect(wa.saveConfig.mock.calls[0][0]).toMatchObject({ canal_mensagem: 'zapp', permitir_whatsapp_pessoal: false });
  });

  it('canal de mensagem: sem valor no banco assume Zapp com reserva liberada', async () => {
    wa.getConfig.mockResolvedValue({ empresa_id: 'empresa-1', chave_configurada: true });
    const { wrapper } = createWrapper();
    render(<WhatsAppConfigPanel />, { wrapper });

    const select = (await screen.findByLabelText('Canal')) as HTMLSelectElement;
    expect(select.value).toBe('auto');
    expect(screen.getByLabelText('Permitir WhatsApp pessoal como reserva').getAttribute('aria-checked')).toBe('true');
  });
});
