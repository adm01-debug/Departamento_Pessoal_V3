import { assertEquals, assertStringIncludes } from 'jsr:@std/assert@^1';
import { montarXMLEventoParaTeste } from './index.ts';

const empresa = { razao_social: 'PROMO BRINDES', cnpj: '12.345.678/0001-99' };

Deno.test('S-2299 sai com infoDeslig estruturado, nao CDATA', () => {
  const xml = montarXMLEventoParaTeste(
    'S-2299',
    empresa,
    { cpfTrab: '12345678901', matricula: '0007', dtDeslig: '2026-02-10', mtvDeslig: '02' },
    '2',
    '2026-02',
  );
  assertStringIncludes(xml, '<evtS-2299');
  assertStringIncludes(xml, '<infoDeslig><mtvDeslig>02</mtvDeslig>');
  assertStringIncludes(xml, '<dtDeslig>2026-02-10</dtDeslig>');
  assertStringIncludes(xml, '<matricula>0007</matricula>');
  assertEquals(xml.includes('<![CDATA['), false);
});
