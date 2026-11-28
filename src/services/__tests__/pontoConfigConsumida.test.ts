import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');
const semComentario = (s: string) =>
  s
    .split('\n')
    .filter((l) => !l.trim().startsWith('--'))
    .join('\n');

const MIGRATION = 'supabase/migrations/20261128130000_ponto_compliance_usa_config.sql';
const ENGINE = 'supabase/functions/processar-ponto/index.ts';
const LOGICA = 'supabase/functions/processar-ponto/logica.ts';

describe('configuracoes_ponto tem consumidor real', () => {
  it('validate_ponto_compliance usa as tres flags que le', () => {
    const sql = semComentario(ler(MIGRATION));
    expect(sql).toMatch(/SELECT \* INTO v_config FROM public\.configuracoes_ponto/);
    for (const flag of ['permite_ponto_offline', 'exige_geolocalizacao', 'exige_reconhecimento_facial']) {
      expect(sql).toContain(flag);
    }
    expect(sql).toMatch(/conformidade_ponto_logs/);
  });

  it('o motor de ponto le tolerancia_minutos em vez de fixar 10', () => {
    const src = ler(ENGINE);
    expect(src).toContain("from('configuracoes_ponto')");
    expect(src).toContain('tolerancia_minutos');
    expect(src).not.toMatch(/const\s+tolerancia\s*=\s*10\s*;/);
  });

  it('a tolerancia resolvida chega ao calculo de atraso e de HE', () => {
    const logica = ler(LOGICA);
    expect(logica).toContain('jornada.toleranciaMin');
    const src = ler(ENGINE);
    const chamada = src.match(/resolverJornada\([\s\S]{0,200}?\)/)?.[0] ?? '';
    expect(chamada).toContain('toleranciaEmpresa');
  });
});
