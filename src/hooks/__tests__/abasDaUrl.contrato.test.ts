import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * useAbaNaUrl devolve a aba padrão quando a clicada não está na lista: a aba esquecida simplesmente não abre.
 * Aqui toda <TabsContent> comandada pela aba do endereço tem de estar na lista de quem a comanda.
 */
const PAGINAS = resolve(process.cwd(), 'src/pages');

function abasForaDaLista(fonte: string): { conferidas: number; fora: string[] } {
  const arquivo = ts.createSourceFile('p.tsx', fonte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const listas = new Map<string, string[]>();
  const fora: string[] = [];
  let conferidas = 0;

  const guardaLista = (no: ts.Node) => {
    if (
      ts.isVariableDeclaration(no) &&
      ts.isArrayBindingPattern(no.name) &&
      no.initializer &&
      ts.isCallExpression(no.initializer) &&
      no.initializer.expression.getText() === 'useAbaNaUrl'
    ) {
      const lista = no.initializer.arguments[1];
      const nome = no.name.elements[0];
      if (lista && ts.isArrayLiteralExpression(lista) && ts.isBindingElement(nome)) {
        listas.set(
          nome.name.getText(),
          lista.elements.filter(ts.isStringLiteral).map((e) => e.text)
        );
      }
    }
    ts.forEachChild(no, guardaLista);
  };
  const valor = (no: ts.JsxOpeningLikeElement) => {
    const atributo = no.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === 'value');
    const inicial = atributo && ts.isJsxAttribute(atributo) ? atributo.initializer : undefined;
    if (!inicial) return undefined;
    return ts.isStringLiteral(inicial) ? inicial.text : inicial.getText().replace(/^\{|\}$/g, '');
  };
  const confere = (no: ts.Node, dono?: string) => {
    if (ts.isJsxElement(no)) {
      const etiqueta = no.openingElement.tagName.getText();
      if (etiqueta === 'Tabs') dono = valor(no.openingElement);
      if (etiqueta === 'TabsContent' && dono && listas.has(dono)) {
        conferidas += 1;
        const aba = valor(no.openingElement) ?? '';
        if (!listas.get(dono)!.includes(aba)) fora.push(aba);
      }
    }
    ts.forEachChild(no, (filho) => confere(filho, dono));
  };
  guardaLista(arquivo);
  confere(arquivo);
  return { conferidas, fora };
}

describe('abas guardadas no endereço', () => {
  // `src/pages/__tests__` não é tela: só arquivo solto em `src/pages` conta.
  const paginas = readdirSync(PAGINAS, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.tsx') && !e.name.endsWith('.test.tsx'))
    .map((e) => ({ nome: e.name, fonte: readFileSync(join(PAGINAS, e.name), 'utf8') }))
    .filter(({ fonte }) => fonte.includes('useAbaNaUrl('));

  it('toda aba da tela está na lista de quem a comanda', () => {
    const erradas = paginas
      .map(({ nome, fonte }) => ({ nome, fora: abasForaDaLista(fonte).fora }))
      .filter(({ fora }) => fora.length > 0);
    expect(erradas).toEqual([]);
  });

  // A varredura continua válida mesmo sem tela usando o hook: quem voltar a
  // guardar a aba no endereço já entra conferido, e o caso abaixo prova a regra.
  it('a conferência acusa a aba esquecida', () => {
    const esquecida = `const [aba, setAba] = useAbaNaUrl('a', ['a']);
      const T = () => <Tabs value={aba}><TabsContent value="a">1</TabsContent><TabsContent value="b"><Tabs value={outra}><TabsContent value="c">2</TabsContent></Tabs></TabsContent></Tabs>;`;
    expect(abasForaDaLista(esquecida)).toEqual({ conferidas: 2, fora: ['b'] });
  });
});
