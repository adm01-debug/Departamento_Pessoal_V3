import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Fingerprint, RefreshCw, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge, type StatusVariant } from '@/components/ui/status-badge';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { useEmpresas } from '@/hooks/useEmpresas';
import { safeErrorMessage } from '@/utils/safeError';
import { safeHref } from '@/utils/safeUrl';
import {
  listarCargosDaEmpresa,
  listarLaudosLtcat,
  listarOrdensServico,
  urlDocumentoSst,
} from '@/services/sst/documentosTecnicosService';
import { dataLocal } from '@/utils/dateLocal';

const VARIANTE_STATUS: Record<string, 'success' | 'secondary' | 'outline'> = {
  ativa: 'success',
  ativo: 'success',
  rascunho: 'outline',
  revisao: 'outline',
  arquivada: 'secondary',
  arquivado: 'secondary',
};

function dataBr(iso: string | null): string {
  if (!iso) return '—';
  return dataLocal(iso).toLocaleDateString('pt-BR');
}

function Hash({ valor }: { valor: string | null }) {
  if (!valor) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1 font-mono text-xs" title={valor}>
      <Fingerprint className="h-3 w-3 text-muted-foreground" />
      {valor.slice(0, 12)}…
    </span>
  );
}

/** Abre o PDF numa URL assinada nova. A URL que a edge devolve na geração vale
 * 5 minutos; sem este botão o documento ficava inacessível depois disso. */
function BotaoBaixar({ path }: { path: string | null }) {
  const [abrindo, setAbrindo] = useState(false);

  if (!path) {
    return (
      <span className="text-xs text-muted-foreground" title="Registro sem PDF no bucket">
        sem arquivo
      </span>
    );
  }

  const abrir = async () => {
    setAbrindo(true);
    try {
      const url = await urlDocumentoSst(path);
      window.open(safeHref(url), '_blank', 'noopener');
    } catch (e) {
      toast.error(safeErrorMessage(e, 'Não foi possível abrir o documento.'));
    } finally {
      setAbrindo(false);
    }
  };

  return (
    <Button variant="ghost" size="sm" onClick={abrir} disabled={abrindo}>
      {abrindo ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />}
      <span className="ml-1">PDF</span>
    </Button>
  );
}

/**
 * ORDENS DE SERVIÇO (NR-01) E LTCAT EMITIDOS.
 *
 * A edge `gerar-ltcat-os` já gravava cada emissão em `sst_ordens_servico` e
 * `sst_ltcat_laudos` e subia o PDF no bucket `sst-programas`, mas nenhuma tela
 * lia essas tabelas: a única forma de ver o documento era a URL assinada de 5
 * minutos devolvida na hora da geração. Esta aba recupera o histórico, com
 * versão, status, responsável técnico, hash e download por URL assinada nova.
 */
export function SSTDocumentosTecnicosTab() {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;

  const os = useQuery({
    queryKey: ['sst-ordens-servico', empresaId],
    enabled: !!empresaId,
    queryFn: () => listarOrdensServico(empresaId as string),
  });
  const ltcat = useQuery({
    queryKey: ['sst-ltcat-laudos', empresaId],
    enabled: !!empresaId,
    queryFn: () => listarLaudosLtcat(empresaId as string),
  });
  const cargos = useQuery({
    queryKey: ['sst-doc-cargos', empresaId],
    enabled: !!empresaId,
    queryFn: () => listarCargosDaEmpresa(empresaId as string),
  });

  const nomeCargo = (id: string | null) =>
    id ? ((cargos.data ?? []).find((c) => c.id === id)?.nome ?? 'cargo não encontrado') : '—';

  if (!empresaId) {
    return <p className="text-sm text-muted-foreground">Selecione uma empresa.</p>;
  }

  const carregando = os.isLoading || ltcat.isLoading;

  return (
    <Card className="rounded-2xl border">
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2 font-display">
            <ShieldCheck className="h-4 w-4 text-primary" /> OS e LTCAT emitidos
          </CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Documentos técnicos já gerados, com versão, responsável técnico, hash e download do PDF.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void os.refetch();
            void ltcat.refetch();
          }}
          disabled={carregando}
          data-testid="recarregar-documentos"
        >
          {carregando ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
          <span className="ml-2">Atualizar</span>
        </Button>
      </CardHeader>

      <CardContent>
        <Tabs defaultValue="os" className="w-full">
          <TabsList className="mb-4 p-1">
            <TabsTrigger value="os" className="gap-2">
              <FileText className="h-4 w-4" /> Ordens de Serviço
            </TabsTrigger>
            <TabsTrigger value="ltcat" className="gap-2">
              <ShieldCheck className="h-4 w-4" /> LTCAT
            </TabsTrigger>
          </TabsList>

          <TabsContent value="os">
            {os.isError ? (
              <EstadoErroConsulta
                variante="compacto"
                titulo="Não foi possível carregar as Ordens de Serviço"
                onTentarNovamente={() => void os.refetch()}
                data-testid="erro-os"
              />
            ) : (
              <Table data-testid="tabela-os">
                <TableHeader>
                  <TableRow>
                    <TableHead>Emitida em</TableHead>
                    <TableHead>Título</TableHead>
                    <TableHead>Alvo</TableHead>
                    <TableHead className="text-right">Riscos</TableHead>
                    <TableHead className="text-right">EPIs</TableHead>
                    <TableHead>Responsável</TableHead>
                    <TableHead>Hash</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">PDF</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {os.isLoading ? (
                    <TableRow>
                      <TableCell colSpan={9} className="py-8 text-center text-sm text-muted-foreground">
                        Carregando…
                      </TableCell>
                    </TableRow>
                  ) : (os.data ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="py-8 text-center text-sm text-muted-foreground">
                        Nenhuma Ordem de Serviço emitida para esta empresa.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (os.data ?? []).map((o) => (
                      <TableRow key={o.id}>
                        <TableCell className="whitespace-nowrap">{dataBr(o.created_at)}</TableCell>
                        <TableCell className="max-w-[16rem] truncate" title={o.titulo}>
                          {o.titulo} <span className="text-muted-foreground">v{o.versao}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {o.escopo === 'cargo' ? nomeCargo(o.cargo_id) : 'Colaborador'}
                        </TableCell>
                        <TableCell className="text-right">{Array.isArray(o.riscos) ? o.riscos.length : 0}</TableCell>
                        <TableCell className="text-right">
                          {Array.isArray(o.epis_obrigatorios) ? o.epis_obrigatorios.length : 0}
                        </TableCell>
                        <TableCell className="max-w-[12rem] truncate" title={o.responsavel_nome ?? ''}>
                          {o.responsavel_nome ?? '—'}
                        </TableCell>
                        <TableCell>
                          <Hash valor={o.hash_sha256} />
                        </TableCell>
                        <TableCell>
                          <StatusBadge
                            status={o.status}
                            tom={VARIANTE_STATUS[o.status] as StatusVariant}
                            label={o.status}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <BotaoBaixar path={o.arquivo_path} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </TabsContent>

          <TabsContent value="ltcat">
            {ltcat.isError ? (
              <EstadoErroConsulta
                variante="compacto"
                titulo="Não foi possível carregar os LTCAT"
                onTentarNovamente={() => void ltcat.refetch()}
                data-testid="erro-ltcat"
              />
            ) : (
              <Table data-testid="tabela-ltcat">
                <TableHeader>
                  <TableRow>
                    <TableHead>Emitido em</TableHead>
                    <TableHead>Título</TableHead>
                    <TableHead>Validade</TableHead>
                    <TableHead className="text-right">Agentes</TableHead>
                    <TableHead>Responsável técnico</TableHead>
                    <TableHead>Hash</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">PDF</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ltcat.isLoading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                        Carregando…
                      </TableCell>
                    </TableRow>
                  ) : (ltcat.data ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                        Nenhum LTCAT emitido para esta empresa.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (ltcat.data ?? []).map((l) => (
                      <TableRow key={l.id}>
                        <TableCell className="whitespace-nowrap">{dataBr(l.data_emissao)}</TableCell>
                        <TableCell className="max-w-[16rem] truncate" title={l.titulo}>
                          {l.titulo} <span className="text-muted-foreground">v{l.versao}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{dataBr(l.data_validade)}</TableCell>
                        <TableCell className="text-right">
                          {Array.isArray(l.agentes_nocivos) ? l.agentes_nocivos.length : 0}
                        </TableCell>
                        <TableCell className="max-w-[14rem] truncate" title={l.responsavel_tecnico_nome}>
                          {l.responsavel_tecnico_nome}
                          {l.responsavel_tecnico_registro ? (
                            <span className="text-muted-foreground"> · {l.responsavel_tecnico_registro}</span>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <Hash valor={l.hash_sha256} />
                        </TableCell>
                        <TableCell>
                          <StatusBadge
                            status={l.status}
                            tom={VARIANTE_STATUS[l.status] as StatusVariant}
                            label={l.status}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <BotaoBaixar path={l.arquivo_path} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
