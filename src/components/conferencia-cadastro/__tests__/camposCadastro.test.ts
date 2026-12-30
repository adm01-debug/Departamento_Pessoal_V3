import { describe, expect, it } from 'vitest';
import type { Diferenca } from '@/services/conferenciaCadastroService';
import {
  escolhaCompleta,
  ehData,
  ehNumero,
  escolhasEmOrdem,
  nomeDaOrigem,
  nomeDoCampo,
  origensDe,
  saidaJunto,
  valorLegivel,
} from '../camposCadastro';

const dif = (id: string, campo: string, valores: Record<string, string | null>) =>
  ({ id, campo, valores, colaborador_id: 'p1', situacao: 'pendente' }) as unknown as Diferenca;

describe('nomes e valores da conferência', () => {
  it('campo e origem conhecidos têm nome; o desconhecido aparece legível, e não some', () => {
    expect([nomeDoCampo('nome_mae'), nomeDoCampo('titulo_zona')]).toEqual(['Nome da mãe', 'Titulo zona']);
    expect([nomeDaOrigem('people_hub'), nomeDaOrigem('dp')]).toEqual(['Banco antigo de pessoas', 'Cadastro atual']);
  });

  it('data, dinheiro, lista e código viram texto que o RH lê', () => {
    expect(valorLegivel('data_admissao', '2024-03-05', {})).toBe('05/03/2024');
    expect(valorLegivel('salario_base', '3600', {}).replace(/\s/g, ' ')).toBe('R$ 3.600,00');
    expect(valorLegivel('tipo_contrato', 'representante', {})).toBe('Representante');
    expect(valorLegivel('supervisor_id', 'g1', { g1: 'Pessoa Gestora' })).toBe('Pessoa Gestora');
    expect(valorLegivel('empregador_id', 'e2', { 'empregador_id:e2': 'Empresa Exemplo, CNPJ 00' })).toBe(
      'Empresa Exemplo, CNPJ 00'
    );
    expect(valorLegivel('empregador_id', 'e9', {})).toBe('Código e9, sem nome nas listas');
    expect(valorLegivel('bitrix_id', '123', {})).toBe('123');
    expect(valorLegivel('celular', null, {})).toBe('Sem informação');
  });

  it('toda data abre calendário e toda quantidade abre número', () => {
    const datas = ['data_admissao', 'rg_data_emissao', 'conjuge_data_nascimento', 'cnh_validade', 'experiencia_fim_1'];
    expect(datas.filter(ehData)).toEqual(datas);
    expect(['celular', 'unidade'].filter(ehData)).toEqual([]);
    expect([ehNumero('jornada_semanal'), ehNumero('matricula')]).toEqual([true, false]);
  });

  it('o cadastro atual vem primeiro', () => {
    expect(origensDe(dif('a', 'celular', { bitrix: '1', dp: '2', carga: '3' })).map((o) => o.origem)).toEqual([
      'dp',
      'bitrix',
      'carga',
    ]);
  });
});

describe('escolhasEmOrdem', () => {
  const data = dif('d', 'data_desligamento', { dp: null, bitrix: '2025-10-01' });
  const situacao = dif('s', 'status', { dp: 'ativo', bitrix: 'desligado' });
  const celular = dif('c', 'celular', { dp: '1', bitrix: '2' });
  const ids = (e: ReturnType<typeof escolhasEmOrdem>) => e.map((x) => x.diferenca.id);

  it('a situação vai antes da data, e a data não é enviada quando já vai junto', () => {
    const e = escolhasEmOrdem([data, celular, situacao], {
      d: { origem: 'bitrix' },
      c: { origem: 'dp' },
      s: { origem: 'bitrix' },
    });
    expect(ids(e)).toEqual(['s', 'c']);
  });

  it('desligado sem data na origem não é enviado: o banco usaria uma data antiga do cadastro', () => {
    const semData = dif('d', 'data_desligamento', { dp: '2020-01-01', carga: '2025-10-01', bitrix: null });
    const escolhas = { s: { origem: 'bitrix' }, d: { origem: 'carga' }, c: { origem: 'dp' } };
    expect(saidaJunto([semData, situacao], escolhas)).toEqual({ tipo: 'sem_data' });
    expect(ids(escolhasEmOrdem([semData, situacao, celular], escolhas))).toEqual(['c']);
    // Sem nenhuma diferença de data aberta, vale o mesmo.
    expect(ids(escolhasEmOrdem([situacao], { s: { origem: 'bitrix' } }))).toEqual([]);
  });

  it('mantendo a pessoa ativa, a data é uma escolha à parte', () => {
    expect(ids(escolhasEmOrdem([data, situacao], { d: { origem: 'dp' }, s: { origem: 'dp' } }))).toEqual(['s', 'd']);
  });

  it('"outro valor" em branco não conta como escolha', () => {
    expect(escolhaCompleta({ origem: 'outro', valor: '  ' })).toBe(false);
    expect(ids(escolhasEmOrdem([celular], { c: { origem: 'outro' } }))).toEqual([]);
    expect(ids(escolhasEmOrdem([celular], { c: { origem: 'outro', valor: '3' } }))).toEqual(['c']);
  });
});
