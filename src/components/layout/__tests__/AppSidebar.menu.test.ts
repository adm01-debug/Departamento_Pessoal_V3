import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { filtrarMenu, menuGroups } from '@/components/layout/AppSidebar';

// Valida a config de dados do menu — é ela que decide para onde cada item
// navega (via `to={item.path}` no NavLink). Ver a justificativa de não montar
// o AppSidebar inteiro no comentário acima de `menuGroups`.

const todosOsItens = menuGroups.flatMap((g) => g.items.map((i) => ({ ...i, grupo: g.id })));

describe('AppSidebar — config do menu', () => {
  it.each([
    ['estrutura', 'Empresas', '/empresas'],
    ['estrutura', 'Cargos', '/cargos'],
    ['estrutura', 'Departamentos', '/departamentos'],
    // Centros de Custo: a rota `/centros-custo` está registrada em App.tsx
    // desde antes, mas não tinha entrada no menu — a página existia sem
    // nenhum caminho de navegação até ela.
    ['estrutura', 'Centros de Custo', '/centros-custo'],
    ['estrutura', 'Locais de Trabalho', '/locais-trabalho'],
    // `/faltas` e `/obrigacoes-fiscais`: rotas registradas em App.tsx com
    // página pronta (485 e 506 linhas) e nenhuma entrada de menu — telas
    // inalcançáveis. Nem a branch `muri` as tinha; a lacuna era da main.
    ['tempo-ausencias', 'Faltas', '/faltas'],
    ['remuneracao', 'Obrigações Fiscais', '/obrigacoes-fiscais'],
    ['gestao-pessoas', 'Times', '/times'],
    ['gestao-pessoas', 'Lotações', '/lotacoes'],
  ])('grupo "%s" contém "%s" apontando para "%s"', (grupo, label, path) => {
    expect(todosOsItens).toContainEqual(expect.objectContaining({ grupo, label, path }));
  });

  // `/sst` aparece duas vezes ("Visão Geral SST" no grupo SST e "SST" em
  // Administração) na main E na muri — é sobra anterior às duas, não desta
  // mudança, e sair daqui seria escopo que o dono não pediu. Fica registrada
  // para que o teste trave QUALQUER duplicata nova sem mascarar esta.
  const DUPLICATAS_CONHECIDAS = ['/sst'];

  it('não introduz rota repetida no menu', () => {
    const paths = todosOsItens.map((i) => i.path);
    const repetidas = [...new Set(paths.filter((p, i) => paths.indexOf(p) !== i))];
    expect(repetidas).toEqual(DUPLICATAS_CONHECIDAS);
  });

  it('todo item tem label e rota absoluta não vazias', () => {
    for (const item of todosOsItens) {
      expect(item.label.trim()).not.toBe('');
      expect(item.path).toMatch(/^\//);
    }
  });
});
<<<<<<< HEAD

describe('AppSidebar — menu por papel', () => {
  const caminhos = (isAdmin: boolean, permitidas: string[], veComissao = false) =>
    filtrarMenu(menuGroups, isAdmin, (r, a) => permitidas.includes(`${r}.${a}`), veComissao).flatMap((g) =>
      g.items.map((i) => i.path)
    );

  it('usuário comum não vê folha, banco, rescisão nem auditoria', () => {
    const vistos = caminhos(false, []);
    for (const p of ['/folha', '/financeiro-bancario', '/calculadora-rescisao', '/desligamentos', '/auditoria']) {
      expect(vistos).not.toContain(p);
    }
    expect(vistos).toContain('/dashboard');
    expect(vistos).toContain('/ponto');
  });

  it('RH vê folha e auditoria, mas não os itens só de admin', () => {
    const vistos = caminhos(false, ['auditoria.read', 'folha.read', 'admissoes.read', 'desligamentos.read']);
    expect(vistos).toEqual(
      expect.arrayContaining(['/folha', '/comissoes', '/auditoria', '/admissoes', '/desligamentos'])
    );
    expect(vistos).not.toContain('/usuarios');
  });

  it('gestor vê a equipe e o ponto, e nada de folha, banco, comissão ou rescisão', () => {
    const vistos = caminhos(false, ['auditoria.read', 'colaboradores.read']);
    for (const p of ['/folha', '/comissoes', '/financeiro-bancario', '/admissoes', '/desligamentos']) {
      expect(vistos).not.toContain(p);
    }
    expect(vistos).toContain('/ponto');
  });

  it('quem foi autorizado a ajustar comissão vê só esse item a mais', () => {
    const antes = caminhos(false, []);
    const depois = caminhos(false, [], true);
    expect(depois.filter((p) => !antes.includes(p))).toEqual(['/comissoes']);
  });

  it('todo item com permissao aponta para rota com a mesma guarda no App.tsx', () => {
    const app = readFileSync('src/App.tsx', 'utf8');
    for (const item of todosOsItens.filter((i) => i.permissao)) {
      const inicio = app.indexOf(`path="${item.path.slice(1)}"`);
      expect(inicio, item.path).toBeGreaterThan(-1);
      expect(app.slice(inicio, inicio + 160), item.path).toContain(`permission="${item.permissao}"`);
    }
  });
});
||||||| parent of e0da7a7acf (fix: telas de folha, banco e rescisao exigem papel e 2FA nao libera em erro)
=======

describe('AppSidebar — menu por papel', () => {
  const caminhos = (isAdmin: boolean, permitidas: string[]) =>
    filtrarMenu(menuGroups, isAdmin, (r, a) => permitidas.includes(`${r}.${a}`)).flatMap((g) =>
      g.items.map((i) => i.path)
    );

  it('usuário comum não vê folha, banco, rescisão nem auditoria', () => {
    const vistos = caminhos(false, []);
    for (const p of ['/folha', '/financeiro-bancario', '/calculadora-rescisao', '/desligamentos', '/auditoria']) {
      expect(vistos).not.toContain(p);
    }
    expect(vistos).toContain('/dashboard');
    expect(vistos).toContain('/ponto');
  });

  it('RH vê folha e auditoria, mas não os itens só de admin', () => {
    const vistos = caminhos(false, ['auditoria.read', 'desligamentos.read']);
    expect(vistos).toEqual(expect.arrayContaining(['/folha', '/auditoria', '/desligamentos']));
    expect(vistos).not.toContain('/usuarios');
  });

  it('todo item com permissao aponta para rota com a mesma guarda no App.tsx', () => {
    const app = readFileSync('src/App.tsx', 'utf8');
    for (const item of todosOsItens.filter((i) => i.permissao)) {
      const inicio = app.indexOf(`path="${item.path.slice(1)}"`);
      expect(inicio, item.path).toBeGreaterThan(-1);
      expect(app.slice(inicio, inicio + 160), item.path).toContain(`permission="${item.permissao}"`);
    }
  });
});
>>>>>>> e0da7a7acf (fix: telas de folha, banco e rescisao exigem papel e 2FA nao libera em erro)
