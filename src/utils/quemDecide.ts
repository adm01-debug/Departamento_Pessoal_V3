import { supabase } from '@/integrations/supabase/client';

/**
 * O banco não diz por que recusou uma decisão (pode_decidir_ajuste_ponto): a tela lista os motivos possíveis.
 * Vale para ajuste de ponto, banco de horas, hora extra e despesa.
 */
export const QUEM_DECIDE =
  'é a sua, é de quem não responde a você, ou o seu login ainda não está ligado ao seu cadastro. Nesses casos quem decide é outra pessoa do RH ou o administrador.';

export const CONTA_SEM_CADASTRO =
  'Sua conta ainda não está ligada ao seu cadastro. Peça ao administrador para ligar. Até lá, quem decide é ele.';

/**
 * Troca a lista de motivos pelo motivo certo quando a conta não está ligada a nenhum cadastro.
 * O administrador decide sem essa ligação: para ele a recusa é outra. Sem resposta do banco, fica a lista.
 */
export async function motivoDeNaoDecidir(texto: string): Promise<string> {
  try {
    const { data: sessao } = await supabase.auth.getSession();
    const conta = sessao.session?.user.id;
    if (!conta) return texto;
    const [papeis, cadastros] = await Promise.all([
      supabase.from('user_roles').select('role').eq('user_id', conta),
      supabase.from('colaboradores').select('id').eq('user_id', conta).limit(1),
    ]);
    if (papeis.error || cadastros.error || papeis.data.some((p) => p.role === 'admin')) return texto;
    return cadastros.data.length === 0 ? CONTA_SEM_CADASTRO : texto;
  } catch {
    return texto;
  }
}
