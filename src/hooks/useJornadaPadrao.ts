import { useQuery } from '@tanstack/react-query';
import { jornadaPadrao } from '@/calculators/tabelas';
import { parametrosFolhaService } from '@/services/folha/parametrosFolhaService';
import { formatDateLocalISO } from '@/utils/dateLocal';

export const CHAVE_JORNADA_PADRAO = ['parametros-fiscais', 'jornada_semanal'];

/** Jornada semanal da empresa, por data. */
export function useJornadaPadrao() {
  const { data: regras, isError } = useQuery({
    queryKey: CHAVE_JORNADA_PADRAO,
    queryFn: () => parametrosFolhaService.jornadas(),
  });
  const hoje = formatDateLocalISO(new Date());
  return { regras, isError, hoje: jornadaPadrao(hoje, regras) };
}
