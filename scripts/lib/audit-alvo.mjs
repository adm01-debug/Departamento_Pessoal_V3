/**
 * Contrato fail-closed comum aos auditores de banco.
 *
 * Sem alvo configurado, a execução local continua informativa (exit 0) — é o
 * contrato que `scripts/tests/db-audit-fail-closed.sh` verifica. O que muda é
 * a saída: antes ela era idêntica a uma auditoria aprovada, e um agente podia
 * rodar `npm run audit:*`, ver verde e relatar "auditado" sem ter olhado o
 * banco.
 *
 * Com `--require-db` — usado em todo lugar onde o resultado conta (job
 * `db-integrity-live`) — o mesmo caminho sai 1.
 */

export function requiresDb() {
  return process.argv.includes('--require-db');
}

export function semAlvo(nome) {
  const motivo = `[${nome}] NAO AUDITADO — nada foi verificado: sem alvo configurado (PGHOST/PG* ou DATABASE_URL).`;
  if (requiresDb()) {
    console.error(`${motivo} --require-db exige o banco: falhando fechado.`);
    return 1;
  }
  console.warn(`${motivo} Use --require-db para falhar fechado.`);
  return 0;
}
