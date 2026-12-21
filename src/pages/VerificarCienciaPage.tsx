/**
 * VerificarCienciaPage — verificação pública do comprovante de ciência de
 * medida disciplinar (MP 2.200-2/2001).
 *
 * Fecha um beco sem saída do produto: `/ciencia-medida/:token` entrega ao
 * colaborador o hash SHA-256 do registro com a instrução "guarde este código,
 * ele comprova a integridade do registro" — e não havia tela nenhuma onde
 * conferir esse código. A RPC `medida_verificar_ciencia_hash` (grant para
 * `anon`, rate limit server-side por IP) existia sem nenhum chamador.
 *
 * Espelha a estrutura de VerificarContratoPage, que faz o mesmo para o hash
 * de assinatura de contrato.
 */
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { CheckCircle2, XCircle, ShieldCheck, Search, Loader2, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  hashCienciaValido,
  mensagemFalhaCiencia,
  TAMANHO_HASH_CIENCIA,
  type VerificacaoCiencia,
} from './verificarCiencia';

const ACAO_LABEL: Record<string, string> = {
  ciencia: 'Ciência registrada',
  recusa: 'Recusa de assinatura registrada',
};

export default function VerificarCienciaPage() {
  const params = useParams<{ hash?: string }>();
  const [hash, setHash] = useState(params.hash ?? '');
  const [loading, setLoading] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);
  const [resultado, setResultado] = useState<VerificacaoCiencia | null>(null);

  /**
   * `auto` = disparo vindo da URL. Esse caminho roda dentro de um efeito e o
   * `react-hooks/set-state-in-effect` da CI acusa setState síncrono ali; o
   * `setTimeout(0)` tira as atualizações do corpo do efeito (mesmo padrão de
   * VerificarContratoPage).
   */
  const verificar = async (valor: string, auto = false) => {
    const disparar = async () => {
      setRateLimited(false);
      if (!hashCienciaValido(valor)) {
        setResultado({
          valid: false,
          reason: `Informe o código completo: ${TAMANHO_HASH_CIENCIA} caracteres hexadecimais.`,
        });
        return;
      }
      setLoading(true);
      try {
        const { data, error } = await supabase.rpc('medida_verificar_ciencia_hash', {
          p_hash: valor.trim().toLowerCase(),
        });
        if (error) throw error;
        setResultado(data as unknown as VerificacaoCiencia);
      } catch (err) {
        const mensagem = err instanceof Error ? err.message : 'Erro ao verificar o comprovante';
        if (mensagem.includes('rate_limit_exceeded')) {
          setRateLimited(true);
          setResultado({ valid: false, reason: 'Muitas tentativas. Aguarde 10 minutos.' });
        } else {
          setResultado({ valid: false, reason: mensagem });
        }
      } finally {
        setLoading(false);
      }
    };

    if (auto) {
      setTimeout(() => void disparar(), 0);
      return;
    }
    await disparar();
  };

  useEffect(() => {
    if (params.hash) void verificar(params.hash, true);
  }, [params.hash]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <ShieldCheck className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-3xl font-bold">Verificação de Ciência</h1>
          <p className="text-muted-foreground">
            Confira o comprovante de ciência (ou recusa) de uma medida disciplinar
            <br />
            registrado eletronicamente, conforme MP 2.200-2/2001
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" aria-hidden /> Consultar por código
            </CardTitle>
            <CardDescription>Cole o código SHA-256 entregue ao colaborador no momento do registro.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                aria-label="Código do comprovante de ciência"
                placeholder="Ex.: a1b2c3d4e5f6..."
                value={hash}
                onChange={(e) => setHash(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && verificar(hash)}
                className="font-mono text-xs"
              />
              <Button onClick={() => verificar(hash)} disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : 'Verificar'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {resultado && (
          <Alert variant={resultado.valid ? 'default' : 'destructive'}>
            {resultado.valid ? (
              <CheckCircle2 className="h-5 w-5" aria-hidden />
            ) : rateLimited ? (
              <Clock className="h-5 w-5" aria-hidden />
            ) : (
              <XCircle className="h-5 w-5" aria-hidden />
            )}
            <AlertTitle>
              {resultado.valid
                ? (ACAO_LABEL[resultado.acao ?? ''] ?? 'Registro autêntico')
                : rateLimited
                  ? 'Aguarde um momento'
                  : 'Comprovante não validado'}
            </AlertTitle>
            <AlertDescription>
              {resultado.valid ? (
                <div className="mt-3 space-y-2 text-sm">
                  {resultado.acao && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Ato registrado</span>
                      <Badge variant={resultado.acao === 'recusa' ? 'destructive' : 'default'}>
                        {resultado.acao === 'recusa' ? 'Recusa de assinatura' : 'Ciência'}
                      </Badge>
                    </div>
                  )}
                  {resultado.empresa_nome && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Empresa</span>
                      <span className="font-medium">{resultado.empresa_nome}</span>
                    </div>
                  )}
                  {resultado.tipo && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Tipo da medida</span>
                      <span className="font-medium">{resultado.tipo}</span>
                    </div>
                  )}
                  {resultado.data_ocorrencia && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Data da ocorrência</span>
                      <span>{format(new Date(`${resultado.data_ocorrencia}T00:00:00`), 'dd/MM/yyyy')}</span>
                    </div>
                  )}
                  {resultado.data_ciencia && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Registrado em</span>
                      <span>
                        {format(new Date(resultado.data_ciencia), "dd 'de' MMMM 'de' yyyy 'às' HH:mm", {
                          locale: ptBR,
                        })}
                      </span>
                    </div>
                  )}
                  {resultado.ip_mascarado && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Origem (mascarada)</span>
                      <span className="font-mono text-xs">{resultado.ip_mascarado}</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-2">{mensagemFalhaCiencia(resultado)}</p>
              )}
            </AlertDescription>
          </Alert>
        )}

        <p className="text-center text-xs text-muted-foreground">
          Verificação pública · o nome do colaborador não é exibido e o endereço de origem aparece mascarado
        </p>
      </div>
    </div>
  );
}
