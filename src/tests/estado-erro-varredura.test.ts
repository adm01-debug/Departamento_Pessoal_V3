import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Guarda da etapa 078 do QA: uma página em `src/pages/` que renderiza estado
 * vazio (EmptyList/EmptyState/"Nenhum…") precisa também saber distinguir
 * falha de ausência de dado — ou seja, mencionar `isError`. Sem isso, a tela
 * afirma "nenhum registro" quando na verdade a consulta caiu.
 *
 * Cota: esta guarda não pode virar número mágico silencioso. Quando uma página
 * é corrigida, reduza a cota no mesmo commit; quando a lista crescer, o teste
 * falha e obriga a decisão explícita.
 */
const COTA_PENDENTES = 0;

function arquivosDe(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return nome === '__tests__' ? [] : arquivosDe(caminho);
    return nome.endsWith('.tsx') ? [caminho] : [];
  });
}

const VAZIO = /EmptyList|EmptyState|Nenhum|nenhum/;

describe('varredura de estado de erro (etapa 078)', () => {
  it('nenhuma página nova renderiza vazio sem saber diferenciar falha', () => {
    const pendentes = arquivosDe('src/pages')
      .filter((arquivo) => {
        const fonte = readFileSync(arquivo, 'utf8');
        // Só interessa quem consulta dado: sem useQuery não há falha a tratar.
        if (!fonte.includes('useQuery')) return false;
        return VAZIO.test(fonte) && !fonte.includes('isError');
      })
      .sort();

    expect(pendentes.length).toBeLessThanOrEqual(COTA_PENDENTES);
    // E108 zerou a fila: toda página que consulta dado e renderiza estado
    // vazio já distingue falha de ausência. Qualquer página nova que volte a
    // confundir as duas coisas quebra este teste.
    expect(pendentes.length).toBe(0);
  });

  it('as telas concluídas nas etapas 076 e 077 não voltam a perder o ramo de erro', () => {
    const concluidas = [
      'src/pages/UsuariosPage.tsx',
      'src/pages/AuditoriaPage.tsx',
      'src/pages/HoleritesPage.tsx',
      'src/pages/BancoHorasPage.tsx',
      'src/pages/ControleAcessoPage.tsx',
      'src/pages/ContratosGeradosPage.tsx',
      'src/pages/PontoPage.tsx',
      'src/pages/DashboardPage.tsx',
      'src/pages/PortalPage.tsx',
    ];
    const semRamo = concluidas.filter((arquivo) => !readFileSync(arquivo, 'utf8').includes('isError'));
    expect(semRamo).toEqual([]);
  });
});
