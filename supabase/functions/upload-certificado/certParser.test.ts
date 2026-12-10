// Etapa 211: prova real contra um .pfx gerado com openssl (autoassinado, só
// para teste — não é certificado ICP-Brasil), senha "senha123", emitido com
// `subj "/C=BR/O=AC Teste Certificadora/CN=AC Teste Certificadora v5"`,
// validade de 365 dias a partir da geração.
import { assertEquals, assertThrows } from 'jsr:@std/assert@1';
import { extrairDadosCertificado } from './certParser.ts';

// prettier-ignore
const PFX_BASE64 =
  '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';

Deno.test('extrairDadosCertificado: lê emissor e validade de um .pfx real, não o que o chamador afirma', () => {
  const dados = extrairDadosCertificado(PFX_BASE64, 'senha123');
  assertEquals(dados.issuer, 'C=BR, O=AC Teste Certificadora, CN=AC Teste Certificadora v5');
  // Datas plausíveis (gerado com --days 365); o importante é vir do arquivo,
  // não de um valor fixo no teste que o chamador poderia ter inventado igual.
  assertEquals(dados.validFrom < dados.validTo, true);
  assertEquals(/^\d{4}-\d{2}-\d{2}$/.test(dados.validFrom), true);
  assertEquals(/^\d{4}-\d{2}-\d{2}$/.test(dados.validTo), true);
});

Deno.test('extrairDadosCertificado: senha errada falha antes de gravar qualquer coisa', () => {
  assertThrows(() => extrairDadosCertificado(PFX_BASE64, 'senha-errada'), Error, 'SENHA_INVALIDA');
});

Deno.test('extrairDadosCertificado: base64 que não é PKCS12 falha com código próprio', () => {
  assertThrows(() => extrairDadosCertificado('bm9ydGhpbmcgdmFsaWRv', 'qualquer'), Error, 'ARQUIVO_INVALIDO');
});
