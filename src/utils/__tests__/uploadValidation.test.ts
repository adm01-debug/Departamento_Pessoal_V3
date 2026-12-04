import { describe, it, expect } from 'vitest';
import { validateUploadFile, sanitizeFileName } from '../uploadValidation';

/** Cabeçalho real do MIME, para a checagem de magic bytes (etapa 017). */
const HEADERS: Record<string, number[]> = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46, 0x2d],
  'image/jpeg': [0xff, 0xd8, 0xff, 0xe0],
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  'image/webp': [0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50],
  'image/heic': [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': [0x50, 0x4b, 0x03, 0x04],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [0x50, 0x4b, 0x03, 0x04],
  'application/msword': [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1],
  'application/vnd.ms-excel': [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1],
  'text/csv': [0x61, 0x3b, 0x62],
  'text/plain': [0x61],
};

function makeFile(name: string, type: string, size: number): File {
  const content = new Uint8Array(size);
  const header = HEADERS[type];
  if (header && size > 0) content.set(header, 0);
  return new File([content], name, { type });
}

describe('validateUploadFile', () => {
  it('accepts a valid PDF file', async () => {
    const file = makeFile('documento.pdf', 'application/pdf', 1024);
    await expect(validateUploadFile(file)).resolves.toBeUndefined();
  });

  it('accepts a valid JPEG image', async () => {
    const file = makeFile('foto.jpg', 'image/jpeg', 500);
    await expect(validateUploadFile(file)).resolves.toBeUndefined();
  });

  it('throws when file exceeds size limit', async () => {
    const file = makeFile('big.pdf', 'application/pdf', 11 * 1024 * 1024);
    await expect(validateUploadFile(file)).rejects.toThrow('10MB');
  });

  it('respects custom maxSizeMB option', async () => {
    const file = makeFile('medium.pdf', 'application/pdf', 3 * 1024 * 1024);
    await expect(validateUploadFile(file, { maxSizeMB: 2 })).rejects.toThrow('2MB');
  });

  it('throws for empty files', async () => {
    const file = makeFile('empty.pdf', 'application/pdf', 0);
    await expect(validateUploadFile(file)).rejects.toThrow('vazio');
  });

  it('throws for .exe extension', async () => {
    const file = makeFile('malware.exe', 'application/octet-stream', 100);
    await expect(validateUploadFile(file)).rejects.toThrow('.exe');
  });

  it('throws for double-extension attack (file.pdf.exe)', async () => {
    const file = makeFile('legit.pdf.exe', 'application/pdf', 100);
    await expect(validateUploadFile(file)).rejects.toThrow('.exe');
  });

  it('throws for .js extension', async () => {
    const file = makeFile('script.js', 'text/javascript', 100);
    await expect(validateUploadFile(file)).rejects.toThrow('.js');
  });

  it('throws for disallowed MIME type', async () => {
    const file = makeFile('archive.zip', 'application/zip', 100);
    await expect(validateUploadFile(file)).rejects.toThrow('MIME');
  });

  it('throws for null byte in filename', async () => {
    const file = new File([new Uint8Array(100)], 'file\x00.pdf', { type: 'application/pdf' });
    await expect(validateUploadFile(file)).rejects.toThrow('inválido');
  });

  it('recusa arquivo cujo conteúdo não é o tipo declarado (zip renomeado para PDF)', async () => {
    const conteudo = new Uint8Array(64);
    conteudo.set([0x50, 0x4b, 0x03, 0x04], 0);
    const file = new File([conteudo], 'contrato.pdf', { type: 'application/pdf' });
    await expect(validateUploadFile(file)).rejects.toThrow('conteúdo do arquivo');
  });

  it('recusa arquivo sem tipo declarado (file.type vazio)', async () => {
    const file = makeFile('sem-tipo.pdf', '', 100);
    await expect(validateUploadFile(file)).rejects.toThrow('identificar o tipo');
  });

  it('recusa executável disfarçado de JPEG', async () => {
    const conteudo = new Uint8Array(64);
    conteudo.set([0x4d, 0x5a], 0); // MZ
    const file = new File([conteudo], 'foto.jpg', { type: 'image/jpeg' });
    await expect(validateUploadFile(file)).rejects.toThrow('conteúdo do arquivo');
  });

  it('accepts xlsx spreadsheets', async () => {
    const file = makeFile('planilha.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 2048);
    await expect(validateUploadFile(file)).resolves.toBeUndefined();
  });

  it('accepts webp and heic images', async () => {
    await expect(validateUploadFile(makeFile('a.webp', 'image/webp', 500))).resolves.toBeUndefined();
    await expect(validateUploadFile(makeFile('a.heic', 'image/heic', 500))).resolves.toBeUndefined();
  });

  it('accepts text/csv files', async () => {
    const file = makeFile('dados.csv', 'text/csv', 512);
    await expect(validateUploadFile(file)).resolves.toBeUndefined();
  });
});

describe('sanitizeFileName', () => {
  it('replaces spaces with underscores', () => {
    expect(sanitizeFileName('my file.pdf')).toBe('my_file.pdf');
  });

  it('replaces special chars with underscore', () => {
    expect(sanitizeFileName('file (1).pdf')).toContain('_');
  });

  it('preserves dots and hyphens', () => {
    const result = sanitizeFileName('my-file.pdf');
    expect(result).toBe('my-file.pdf');
  });

  it('truncates to 200 chars', () => {
    const long = 'a'.repeat(250) + '.pdf';
    expect(sanitizeFileName(long).length).toBeLessThanOrEqual(200);
  });
});
