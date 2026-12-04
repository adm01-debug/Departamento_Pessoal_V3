// Verificação de magic bytes (assinatura real do arquivo) — §6.14.
// O MIME type declarado pelo navegador é auto-referido: um .exe renomeado
// para .pdf passa na checagem de extensão. Aqui comparamos os primeiros
// bytes com as assinaturas conhecidas. Qualquer upload do app deve passar
// por esta validação antes de ir ao storage — desde a etapa 017 do QA ela é
// chamada de dentro de `validateUploadFile`, não por cada tela.
export type SignedFileType =
  | 'application/pdf'
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/heic'
  | 'application/x-pkcs12';

interface Signature {
  bytes: number[];
  /** Deslocamento onde a assinatura começa (alguns formatos têm cabeçalho). */
  offset?: number;
}

const SIGNATURES: Record<SignedFileType, Signature[]> = {
  'application/pdf': [{ bytes: [0x25, 0x50, 0x44, 0x46] }], // %PDF
  'image/jpeg': [{ bytes: [0xff, 0xd8, 0xff] }], // JFIF/EXIF
  'image/png': [{ bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }], // PNG
  'image/webp': [{ bytes: [0x52, 0x49, 0x46, 0x46] }], // RIFF
  'image/heic': [{ bytes: [0x66, 0x74, 0x79, 0x70], offset: 4 }], // ISO-BMFF
  // PKCS#12 (certificados .pfx/.p12): ASN.1 SEQUENCE — varia por emissor,
  // então aceitamos apenas o primeiro byte 0x30 como sanity check.
  'application/x-pkcs12': [{ bytes: [0x30] }],
};

/**
 * Assinaturas aceitas além do tipo declarado, porque o próprio sistema gera
 * esses arquivos e o formato real não é o MIME:
 *  - OOXML (.docx/.xlsx) é ZIP — `50 4B 03 04`;
 *  - .doc/.xls legados são OLE2 — `D0 CF 11 E0 A1 B1 1A E1`;
 *  - WebP/HEIC são contêineres RIFF/ISO-BMFF, com a marca depois do cabeçalho.
 */
const CONTAINERS: Signature[] = [
  { bytes: [0x50, 0x4b, 0x03, 0x04] }, // zip / ooxml
  { bytes: [0x50, 0x4b, 0x05, 0x06] }, // zip vazio
  { bytes: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] }, // OLE2 (doc/xls)
  { bytes: [0x52, 0x49, 0x46, 0x46] }, // RIFF (webp)
  { bytes: [0x66, 0x74, 0x79, 0x70], offset: 4 }, // ISO-BMFF 'ftyp' (heic)
];

/** Tipos de texto não têm assinatura binária: passam só pela extensão/MIME. */
const TEXT_TYPES = new Set(['text/plain', 'text/csv']);

const HEADER_BYTES = 16;

function matches(header: Uint8Array, sig: Signature): boolean {
  const at = sig.offset ?? 0;
  return sig.bytes.every((b, i) => header[at + i] === b);
}

async function readHeader(file: File): Promise<Uint8Array> {
  const buffer = await file.slice(0, HEADER_BYTES).arrayBuffer();
  return new Uint8Array(buffer);
}

export async function hasValidSignature(file: File, declaredType: SignedFileType): Promise<boolean> {
  const sigs = SIGNATURES[declaredType];
  if (!sigs) return false;
  const header = await readHeader(file);
  return sigs.some((sig) => matches(header, sig));
}

/**
 * O arquivo bate com o MIME declarado? Tipos de texto passam (não têm
 * assinatura), HEIC/WebP/DOC/XLS são aceitos pelos contêineres e **qualquer**
 * arquivo cujo cabeçalho seja de formato executável/compactado desconhecido
 * (`MZ`, ELF, ZIP que não seja OOXML) é recusado quando o tipo é PDF/imagem.
 */
export async function matchesDeclaredType(file: File, declaredType: string): Promise<boolean> {
  if (TEXT_TYPES.has(declaredType)) return true;
  const header = await readHeader(file);

  const expected = SIGNATURES[declaredType as SignedFileType];
  if (expected) return expected.some((sig) => matches(header, sig));

  if (declaredType === 'image/webp' || declaredType === 'image/heic') {
    return CONTAINERS.some((sig) => matches(header, sig));
  }
  const ooxml = [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ];
  if (ooxml.includes(declaredType)) {
    return CONTAINERS.slice(0, 2).some((sig) => matches(header, sig));
  }
  if (declaredType === 'application/msword' || declaredType === 'application/vnd.ms-excel') {
    return matches(header, CONTAINERS[2]);
  }
  return false;
}
