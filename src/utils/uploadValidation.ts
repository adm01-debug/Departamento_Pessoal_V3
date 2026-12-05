import { matchesDeclaredType } from './fileSignature';

const ALLOWED_DOCUMENT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
]);

const DANGEROUS_EXTENSIONS = new Set([
  'exe',
  'bat',
  'cmd',
  'com',
  'msi',
  'scr',
  'pif',
  'js',
  'vbs',
  'wsf',
  'ps1',
  'sh',
  'bash',
  'php',
  'asp',
  'aspx',
  'jsp',
  'cgi',
  'svg',
  'html',
  'htm',
  'xhtml',
]);

/**
 * Porteira única de todo upload do app.
 *
 * Etapa 017 do QA: além de tamanho, extensão e MIME declarado, confere os
 * magic bytes (`fileSignature.ts`) — um `.zip` renomeado para `.pdf` declarando
 * `application/pdf` passava antes. A checagem fica AQUI, não em cada tela,
 * porque o padrão "utilitário disponível" falhou: em meses só 1 de 12 pontos
 * chamava a validação de assinatura por conta própria.
 *
 * Tipo declarado em branco (`file.type === ''`, comum em arquivo arrastado de
 * algumas origens) agora é recusado: a regra antiga (`if (file.type && ...)`)
 * deixava passar qualquer coisa.
 *
 * Não há varredura de conteúdo (antivírus) — decisão registrada na PR da
 * etapa 017: exige serviço externo ou Edge Function com ClamAV (custo e
 * infraestrutura), fora do escopo desta entrega.
 */
export async function validateUploadFile(file: File, options?: { maxSizeMB?: number }): Promise<void> {
  const maxSize = (options?.maxSizeMB ?? 10) * 1024 * 1024;

  if (file.size > maxSize) {
    throw new Error(`Arquivo excede o limite de ${options?.maxSizeMB ?? 10}MB`);
  }

  if (file.size === 0) {
    throw new Error('Arquivo está vazio');
  }

  // Check ALL extensions in the filename (double-extension attack: file.pdf.exe)
  const parts = file.name.split('.');
  for (let i = 1; i < parts.length; i++) {
    const ext = parts[i].toLowerCase();
    if (DANGEROUS_EXTENSIONS.has(ext)) {
      throw new Error(`Tipo de arquivo não permitido: .${ext}`);
    }
  }

  if (file.name.includes('\x00')) {
    throw new Error('Nome de arquivo inválido');
  }

  if (!file.type) {
    throw new Error('Não foi possível identificar o tipo do arquivo');
  }

  if (!ALLOWED_DOCUMENT_TYPES.has(file.type)) {
    throw new Error(`Tipo MIME não permitido: ${file.type}`);
  }

  // Conteúdo tem de bater com o tipo declarado: extensão e MIME são do navegador.
  if (!(await matchesDeclaredType(file, file.type))) {
    throw new Error('O conteúdo do arquivo não corresponde ao tipo informado');
  }
}

export function sanitizeFileName(name: string): string {
  return name
    .replace(/[^\w.\-\s]/g, '_')
    .replace(/\s+/g, '_')
    .substring(0, 200);
}
