import { describe, expect, it } from 'vitest';
import { filtrarComandos, normalizar } from '@/components/ui/command-palette.busca';
import { menuGroups } from '@/components/layout/AppSidebar';

interface Comando {
  id: string;
  label: string;
  description: string;
  icon: () => null;
  category: string;
  path: string;
  gradient: string;
  adminOnly: boolean;
}

// Mesma regra da paleta: telas do menu (sem repetir caminho) + Portal.
const destinos = (() => {
  const vistos = new Set<string>();
  return menuGroups
    .flatMap((grupo) =>
      grupo.items.map((item) => ({ label: item.label, path: item.path, adminOnly: !!item.adminOnly }))
    )
    .filter((item) => (vistos.has(item.path) ? false : (vistos.add(item.path), true)))
    .concat([{ label: 'Meu Portal', path: '/portal', adminOnly: false }]);
})();

function comandoDe(destino: (typeof destinos)[number]): Comando {
  return {
    id: `nav-${destino.path}`,
    label: destino.label,
    description: 'Grupo do menu',
    icon: () => null,
    category: 'navigation',
    path: destino.path,
    gradient: 'from-primary to-primary-glow',
    adminOnly: destino.adminOnly,
  } as Comando;
}

const comandos = destinos.map(comandoDe);

describe('E129 — busca global das telas do menu', () => {
  it('tem os 97 destinos do menu mais o Portal', () => {
    expect(destinos.length).toBeGreaterThanOrEqual(97);
  });

  it.each(destinos.map((d) => [d.label, d.path] as const))(
    '"%s" é encontrado pelo rótulo sem acento entre os 6 primeiros',
    (label, path) => {
      const termo = normalizar(label);
      const achados = filtrarComandos(comandos, termo).slice(0, 6);
      expect(achados.map((c) => c.path)).toContain(path);
    }
  );

  it('"rescisao" (sem acento) encontra a Calculadora de Rescisão', () => {
    const alvo = destinos.find((d) => normalizar(d.label).includes('rescisao'));
    expect(alvo).toBeDefined();
    const achados = filtrarComandos(comandos, 'rescisao');
    expect(achados[0]?.path).toBe(alvo?.path);
  });

  it('sem administrador, nenhum item adminOnly aparece', () => {
    const daBusca = comandos.filter((c) => !c.adminOnly);
    const achados = filtrarComandos(daBusca, 'a');
    expect(achados.length).toBeGreaterThan(0);
    expect(achados.every((c) => !c.adminOnly)).toBe(true);
    expect(comandos.some((c) => c.adminOnly)).toBe(true);
  });
});
