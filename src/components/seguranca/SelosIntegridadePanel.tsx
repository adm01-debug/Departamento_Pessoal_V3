import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ShieldCheck, ShieldAlert } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { ordenarSelos, resumirSelos, type SeloIntegridadeRow } from './selosIntegridade';

/**
 * Resultado da RPC `sec_verify_seals_admin` — recalcula o hash de integridade
 * de cada linha das 14 tabelas seladas (folha, ponto, férias, desligamentos,
 * holerites, medidas, ASOs, EPIs, eSocial, CNAB, afastamentos, CAT,
 * documentos assinados) e devolve, por tabela, quantas linhas têm selo e
 * quantas divergem do conteúdo atual — ou seja, foram alteradas fora do fluxo
 * que recalcula o selo.
 *
 * A RPC é `SECURITY DEFINER` e levanta `insufficient_privilege` para quem não
 * é admin: o painel distingue erro de lista vazia para não dar falsa sensação
 * de segurança (mesmo contrato do PolicyAuditPanel).
 *
 * Até esta tela, a RPC existia no banco sem nenhum chamador: divergência de
 * selo em dado probatório não aparecia em lugar nenhum do sistema.
 */
async function fetchSelos(): Promise<SeloIntegridadeRow[]> {
  const { data, error } = await supabase.rpc('sec_verify_seals_admin');
  if (error) throw error;
  return (data ?? []) as SeloIntegridadeRow[];
}

export function SelosIntegridadePanel() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['sec_verify_seals_admin'],
    queryFn: fetchSelos,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  if (isLoading) {
    return (
      <Card className="border-border/30">
        <CardContent className="py-12 flex justify-center">
          <Spinner />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="border-border/30">
        <CardContent className="py-12 text-center text-sm text-muted-foreground italic">
          Verificação de selos disponível apenas para administradores.
        </CardContent>
      </Card>
    );
  }

  const linhas = ordenarSelos(data ?? []);
  const resumo = resumirSelos(linhas);
  const intacto = resumo.divergentes === 0;

  return (
    <Card className="border-border/30">
      <CardHeader>
        <CardTitle className="text-heading font-display flex items-center gap-2">
          {intacto ? (
            <ShieldCheck className="h-5 w-5 text-success" aria-hidden />
          ) : (
            <ShieldAlert className="h-5 w-5 text-destructive" aria-hidden />
          )}
          Selos de Integridade
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Recalcula o hash de cada registro selado (folha, ponto, férias, desligamentos, holerites, medidas, ASOs, EPIs,
          eSocial, CNAB, afastamentos e CAT) e compara com o selo gravado. Divergência significa registro probatório
          alterado fora do fluxo do sistema.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border p-3">
            <p className="text-xs font-medium text-muted-foreground">Registros selados</p>
            <p className="text-2xl font-semibold mt-1">{resumo.selados}</p>
          </div>
          <div className={`rounded-lg border p-3 ${intacto ? '' : 'border-destructive/40 bg-destructive/5'}`}>
            <p className="text-xs font-medium text-muted-foreground">Selos divergentes</p>
            <p className={`text-2xl font-semibold mt-1 ${intacto ? '' : 'text-destructive'}`}>{resumo.divergentes}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs font-medium text-muted-foreground">Tabelas verificadas</p>
            <p className="text-2xl font-semibold mt-1">{resumo.tabelas}</p>
          </div>
        </div>

        {linhas.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhuma tabela selada tem registro para verificar ainda.
          </p>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead>Tabela</TableHead>
                  <TableHead className="w-[140px]">Registros selados</TableHead>
                  <TableHead className="w-[160px]">Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((linha) => (
                  <TableRow key={linha.tabela}>
                    <TableCell className="font-mono text-xs font-semibold">{linha.tabela}</TableCell>
                    <TableCell className="text-sm">{linha.selados}</TableCell>
                    <TableCell>
                      {(linha.divergentes ?? 0) > 0 ? (
                        <Badge variant="destructive" className="text-[10px]">
                          {linha.divergentes} divergente(s)
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          Íntegra
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default SelosIntegridadePanel;
