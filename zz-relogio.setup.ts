import { vi, beforeEach, afterAll } from 'vitest';
const alvo = process.env.RELOGIO as string;
const fixa = () => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(`${alvo}T12:00:00`)); };
fixa();
beforeEach(fixa);
afterAll(() => { process.stdout.write(`[relogio do teste: ${new Date().toISOString().slice(0, 10)}]\n`); vi.useRealTimers(); });
