/**
 * Confere se as faixas de INSS/IRRF guardadas no banco (`faixas_inss` e
 * `faixas_irrf`) batem com a fonte única do cálculo
 * (`supabase/functions/_shared/tabelasLegais.ts`).
 *
 * O banco NÃO alimenta mais o cálculo. Antes a tela trocava a tabela pela do
 * banco e a Edge não, então publicar uma faixa só no banco fazia a mesma pessoa
 * ter dois impostos: um na tela e outro no holerite. Agora a diferença vira
 * aviso no registro de erros, e o número usado é um só.
 *
 * Falha é não-fatal de propósito: se a consulta cair, o cálculo não muda.
 */

import { INSS, IRRF, type Vigencia } from '../../supabase/functions/_shared/tabelasLegais';
import { getINSSTable, getIRRFTable, type INSSTable, type IRRFTable } from './dominioService';
import { loggerService } from './loggerService';
import { supabase } from '@/integrations/supabase/client';

/** Uma linha por faixa, em texto comparável: 'limite|aliquota|dedução'. */
type Assinatura = string[];

const numero = (v: number | null | undefined) => (v === null || v === undefined ? 'sem teto' : Number(v).toFixed(4));

export function assinaturaDoBanco(linhas: Array<INSSTable | IRRFTable>): Assinatura {
  return linhas
    .slice()
    .sort((a, b) => (a.limite ?? Infinity) - (b.limite ?? Infinity))
    .map((l) => `${numero(l.limite)}|${numero(l.aliquota)}|${numero('deducao' in l ? l.deducao : 0)}`);
}

/** Tabela em vigor no fim do ano, que é o que a cópia por ano do banco consegue guardar. */
export function assinaturaDaFonte(
  vigencias: Vigencia<{ faixas: Array<{ limite: number; aliquota: number; deducao?: number }> }>[],
  ano: number
): Assinatura {
  const dia = `${ano}-12-31`;
  const faixas = vigencias.find((v) => v.de <= dia && dia <= v.ate)?.valor?.faixas ?? [];
  return faixas.map(
    (f) => `${f.limite === Infinity ? 'sem teto' : numero(f.limite)}|${numero(f.aliquota)}|${numero(f.deducao ?? 0)}`
  );
}

/**
 * Compara o ano corrente e o seguinte. Devolve as diferenças encontradas, por
 * exemplo 'INSS 2027'. Banco vazio para o ano não é diferença: a cópia é opcional.
 */
export async function conferirFaixasDoBanco(anoAtual = new Date().getFullYear()): Promise<string[]> {
  const divergentes: string[] = [];
  for (const ano of [anoAtual, anoAtual + 1]) {
    const inss = assinaturaDoBanco(await getINSSTable(ano));
    if (inss.length > 0 && inss.join() !== assinaturaDaFonte(INSS, ano).join()) divergentes.push(`INSS ${ano}`);
    const irrf = assinaturaDoBanco(await getIRRFTable(ano));
    if (irrf.length > 0 && irrf.join() !== assinaturaDaFonte(IRRF, ano).join()) divergentes.push(`IRRF ${ano}`);
  }
  if (divergentes.length > 0) {
    loggerService.warn(
      'Faixas do banco diferentes da fonte única do cálculo. O cálculo usa a fonte única; atualize as duas juntas.',
      { divergentes }
    );
  }
  return divergentes;
}

let instalado = false;

/**
 * Roda a conferência uma vez por sessão autenticada. A Edge `tabelas-dominio`
 * exige sessão, então conferir antes do login só produziria um 401.
 *
 * Idempotente: chamadas repetidas (StrictMode, remontagem) não reassinam.
 */
export function instalarFaixasTributarias(): void {
  if (instalado) return;
  instalado = true;

  const conferir = () => {
    void conferirFaixasDoBanco().catch((erro: unknown) => {
      loggerService.warn('Não foi possível conferir as faixas de INSS/IRRF do banco', { erro: String(erro) });
    });
  };

  void supabase.auth.getSession().then(({ data }) => {
    if (data.session) conferir();
  });

  supabase.auth.onAuthStateChange((evento, sessao) => {
    if (evento === 'SIGNED_IN' && sessao) conferir();
  });
}
