import { describe, it, expect, beforeEach } from 'vitest';
import { CHAVE_PAPEIS_DEV, papeisDevOverride } from '../papeisDevOverride';

/**
 * Papéis determinísticos dos cenários E2E em DEV. A guarda de "só em DEV"
 * (`import.meta.env.DEV`) é resolvida no build; aqui cobrimos o parsing, que é
 * onde uma chave malformada poderia rebaixar o usuário em vez de ignorar.
 */
describe('papeisDevOverride', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('sem a chave, devolve null (segue o RPC real)', () => {
    expect(papeisDevOverride()).toBeNull();
  });

  it('normaliza e descarta papéis que não existem no enum do banco', () => {
    window.localStorage.setItem(CHAVE_PAPEIS_DEV, JSON.stringify([' GESTOR ', 'rh', 'imperador']));
    expect(papeisDevOverride()).toEqual(['gestor', 'rh']);
  });

  it('lista vazia ou inválida não rebaixa ninguém', () => {
    window.localStorage.setItem(CHAVE_PAPEIS_DEV, JSON.stringify([]));
    expect(papeisDevOverride()).toBeNull();
    window.localStorage.setItem(CHAVE_PAPEIS_DEV, JSON.stringify({ papeis: ['gestor'] }));
    expect(papeisDevOverride()).toBeNull();
    window.localStorage.setItem(CHAVE_PAPEIS_DEV, 'nao-e-json');
    expect(papeisDevOverride()).toBeNull();
  });
});
