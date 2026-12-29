import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

const { mockCsv, mockJson, mockDownload, mockPii, mockToast } = vi.hoisted(() => ({
  mockCsv: vi.fn(),
  mockJson: vi.fn(),
  mockDownload: vi.fn(),
  mockPii: vi.fn(),
  mockToast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/services/backupService', () => ({
  exportarBackupCSV: mockCsv,
  exportarBackupJSON: mockJson,
  downloadBlob: mockDownload,
}));
vi.mock('@/services/piiAccessLogService', () => ({ registrarAcessoPII: mockPii }));
vi.mock('sonner', () => ({ toast: mockToast }));
vi.mock('framer-motion', () => ({
  motion: new Proxy({}, { get: () => (props: Record<string, unknown>) => React.createElement('div', props) }),
}));

let empresaAtual: { id: string } | null = { id: 'emp-1' };
vi.mock('@/contexts/EmpresaContext', () => ({
  useEmpresa: () => ({ empresaAtual }),
}));

import BackupPage from '../BackupPage';

const STATS = { registros: 42, tabelas: 10, tamanho: '12 KB' };

describe('BackupPage (seguranca--0046)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    empresaAtual = { id: 'emp-1' };
    mockCsv.mockResolvedValue({ blob: new Blob(['a']), fileName: 'backup.csv', stats: STATS });
    mockJson.mockResolvedValue({ blob: new Blob(['{}']), fileName: 'backup.json', stats: STATS });
  });

  it('exporta CSV, dispara download e registra a trilha de PII', async () => {
    render(
      <MemoryRouter>
        <BackupPage />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: /exportar csv/i }));

    await waitFor(() => expect(mockCsv).toHaveBeenCalledWith('emp-1'));
    expect(mockDownload).toHaveBeenCalledWith(expect.any(Blob), 'backup.csv');
    expect(mockPii).toHaveBeenCalledWith('backup_completo', 'export', { empresaId: 'emp-1', registroCount: 42 });
    expect(mockToast.success).toHaveBeenCalled();
    // O histórico local passa a contar 1 backup.
    await waitFor(() => expect(screen.getByText('1')).toBeInTheDocument());
  });

  it('sem empresa selecionada não exporta e avisa', async () => {
    empresaAtual = null;
    render(
      <MemoryRouter>
        <BackupPage />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: /exportar json/i }));

    expect(mockJson).not.toHaveBeenCalled();
    expect(mockToast.error).toHaveBeenCalledWith(expect.stringMatching(/selecione uma empresa/i));
  });

  it('erro do serviço vira toast e não grava histórico', async () => {
    mockJson.mockRejectedValue(new Error('falha de rede'));
    render(
      <MemoryRouter>
        <BackupPage />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: /exportar json/i }));

    await waitFor(() => expect(mockToast.error).toHaveBeenCalled());
    expect(mockPii).not.toHaveBeenCalled();
    expect(mockDownload).not.toHaveBeenCalled();
  });
});
