import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { safeHref } from '@/utils/safeUrl';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks/useEmpresas';
import {
  listarCargosDaEmpresa,
  listarColaboradoresDaEmpresa,
  listarEpisDaEmpresa,
  listarRiscosDaEmpresa,
  medidasDoTexto,
  riscoParaAgenteNocivo,
  riscoParaItemOs,
} from '@/services/sst/documentosTecnicosService';

type Escopo = 'cargo' | 'colaborador';

function ListaSelecao({
  titulo,
  vazio,
  itens,
  marcados,
  alternar,
  testId,
}: {
  titulo: string;
  vazio: string;
  itens: { id: string; rotulo: string; detalhe?: string }[];
  marcados: Set<string>;
  alternar: (id: string) => void;
  testId: string;
}) {
  return (
    <div>
      <p className="text-sm font-medium leading-none">{titulo}</p>
      {itens.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">{vazio}</p>
      ) : (
        <div
          className="mt-1 max-h-40 space-y-2 overflow-y-auto rounded-lg border border-border/40 p-3"
          data-testid={testId}
        >
          {itens.map((i) => (
            <label key={i.id} className="flex cursor-pointer items-start gap-2 text-sm">
              <Checkbox checked={marcados.has(i.id)} onCheckedChange={() => alternar(i.id)} aria-label={i.rotulo} />
              <span>
                {i.rotulo}
                {i.detalhe ? <span className="text-muted-foreground"> — {i.detalhe}</span> : null}
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Emissão de Ordem de Serviço (NR-01) e de LTCAT pela edge `gerar-ltcat-os`.
 *
 * A OS ia para a edge com `cargo_id: crypto.randomUUID()` e riscos/medidas/EPIs
 * sempre vazios: o insert batia na FK `sst_ordens_servico_cargo_id_fkey` e a
 * emissão falhava com "internal" depois de o PDF já ter subido no bucket; e o
 * documento, se tivesse gravado, não teria nenhum dos itens que a NR-01 exige.
 * Agora o alvo é um cargo ou colaborador real da empresa e o conteúdo vem do
 * inventário de riscos (entrada do PGR) e do cadastro de EPIs.
 */
export function GerarLtcatOsButton() {
  const { empresaAtual } = useEmpresas();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tipo, setTipo] = useState<'os' | 'ltcat'>('os');
  const [escopo, setEscopo] = useState<Escopo>('cargo');
  const [cargoId, setCargoId] = useState('');
  const [colaboradorId, setColaboradorId] = useState('');
  const [riscosMarcados, setRiscosMarcados] = useState<Set<string>>(new Set());
  const [episMarcados, setEpisMarcados] = useState<Set<string>>(new Set());
  const [form, setForm] = useState({
    titulo: '',
    responsavel_nome: '',
    responsavel_registro: '',
    responsavel_cargo: '',
    responsavel_tipo: 'engenheiro' as 'engenheiro' | 'medico',
    descricao: '',
    medidas: '',
    procedimentos: '',
    conclusao: '',
  });

  const empresaId = empresaAtual?.id;
  const habilitado = open && !!empresaId;

  const cargos = useQuery({
    queryKey: ['sst-doc-cargos', empresaId],
    enabled: habilitado && tipo === 'os' && escopo === 'cargo',
    queryFn: () => listarCargosDaEmpresa(empresaId as string),
  });
  const colaboradores = useQuery({
    queryKey: ['sst-doc-colaboradores', empresaId],
    enabled: habilitado && tipo === 'os' && escopo === 'colaborador',
    queryFn: () => listarColaboradoresDaEmpresa(empresaId as string),
  });
  const riscos = useQuery({
    queryKey: ['sst-doc-riscos', empresaId],
    enabled: habilitado,
    queryFn: () => listarRiscosDaEmpresa(empresaId as string),
  });
  const epis = useQuery({
    queryKey: ['sst-doc-epis', empresaId],
    enabled: habilitado && tipo === 'os',
    queryFn: () => listarEpisDaEmpresa(empresaId as string),
  });

  const riscosSelecionados = useMemo(
    () => (riscos.data ?? []).filter((r) => riscosMarcados.has(r.id)),
    [riscos.data, riscosMarcados]
  );
  const episSelecionados = useMemo(
    () => (epis.data ?? []).filter((e) => episMarcados.has(e.id)),
    [epis.data, episMarcados]
  );

  const alternar = (setter: (fn: (s: Set<string>) => Set<string>) => void) => (id: string) =>
    setter((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(id)) proximo.delete(id);
      else proximo.add(id);
      return proximo;
    });

  const handleGerar = async () => {
    if (!empresaId) {
      toast.error('Selecione uma empresa');
      return;
    }
    if (!form.titulo || !form.responsavel_nome) {
      toast.error('Preencha título e responsável técnico');
      return;
    }
    if (tipo === 'os' && escopo === 'cargo' && !cargoId) {
      toast.error('Escolha o cargo da Ordem de Serviço');
      return;
    }
    if (tipo === 'os' && escopo === 'colaborador' && !colaboradorId) {
      toast.error('Escolha o colaborador da Ordem de Serviço');
      return;
    }
    if (tipo === 'ltcat' && !form.responsavel_registro) {
      toast.error('O LTCAT exige o registro profissional do responsável (CREA/CRM)');
      return;
    }

    setLoading(true);
    try {
      const payload =
        tipo === 'os'
          ? {
              tipo: 'os',
              empresa_id: empresaId,
              escopo,
              ...(escopo === 'cargo' ? { cargo_id: cargoId } : { colaborador_id: colaboradorId }),
              titulo: form.titulo,
              descricao_atividades: form.descricao,
              riscos: riscosSelecionados.map(riscoParaItemOs),
              medidas_controle: medidasDoTexto(form.medidas),
              epis_obrigatorios: episSelecionados.map((e) => (e.ca ? `${e.nome} (CA ${e.ca})` : e.nome)),
              procedimentos_emergencia: form.procedimentos,
              responsavel_nome: form.responsavel_nome,
              responsavel_cargo: form.responsavel_cargo,
              responsavel_registro: form.responsavel_registro,
            }
          : {
              tipo: 'ltcat',
              empresa_id: empresaId,
              titulo: form.titulo,
              agentes_nocivos: riscosSelecionados.map(riscoParaAgenteNocivo),
              conclusao: form.conclusao || 'Ambiente laboral avaliado conforme NR-15.',
              responsavel_tecnico_nome: form.responsavel_nome,
              responsavel_tecnico_registro: form.responsavel_registro,
              responsavel_tecnico_tipo: form.responsavel_tipo,
              aposentadoria_especial: { aplicavel: false },
            };

      const { data, error } = await supabase.functions.invoke('gerar-ltcat-os', { body: payload });
      if (error) throw error;
      if (data?.signed_url) {
        window.open(safeHref(data.signed_url), '_blank', 'noopener');
      }
      // A aba "OS e LTCAT" lista o que foi emitido; sem invalidar, o documento
      // novo só aparecia no próximo recarregamento da página.
      void queryClient.invalidateQueries({ queryKey: ['sst-ordens-servico', empresaId] });
      void queryClient.invalidateQueries({ queryKey: ['sst-ltcat-laudos', empresaId] });
      toast.success(`${tipo === 'os' ? 'Ordem de Serviço' : 'LTCAT'} gerado — v${data?.versao}`);
      setOpen(false);
    } catch (e) {
      toast.error(safeErrorMessage(e, 'Falha ao gerar documento.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="rounded-xl">
          <FileText className="mr-2 h-4 w-4" />
          Gerar LTCAT / OS
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Gerar Documento Técnico SST</DialogTitle>
          <DialogDescription>
            Ordem de Serviço (NR-01) ou Laudo Técnico das Condições Ambientais do Trabalho (LTCAT).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="sst-doc-tipo">Tipo de documento</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as 'os' | 'ltcat')}>
              <SelectTrigger id="sst-doc-tipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="os">Ordem de Serviço (NR-01)</SelectItem>
                <SelectItem value="ltcat">LTCAT — Laudo Técnico</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="sst-doc-titulo">Título</Label>
            <Input
              id="sst-doc-titulo"
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              placeholder="Ex: OS Operador de Empilhadeira"
            />
          </div>

          {tipo === 'os' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="sst-doc-escopo">Emitida para</Label>
                  <Select value={escopo} onValueChange={(v) => setEscopo(v as Escopo)}>
                    <SelectTrigger id="sst-doc-escopo">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cargo">Um cargo</SelectItem>
                      <SelectItem value="colaborador">Um colaborador</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  {escopo === 'cargo' ? (
                    <>
                      <Label htmlFor="sst-doc-cargo">Cargo</Label>
                      <Select value={cargoId} onValueChange={setCargoId}>
                        <SelectTrigger id="sst-doc-cargo" aria-label="Cargo">
                          <SelectValue placeholder={cargos.isLoading ? 'Carregando…' : 'Selecione o cargo'} />
                        </SelectTrigger>
                        <SelectContent>
                          {(cargos.data ?? []).map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.nome}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </>
                  ) : (
                    <>
                      <Label htmlFor="sst-doc-colaborador">Colaborador</Label>
                      <Select value={colaboradorId} onValueChange={setColaboradorId}>
                        <SelectTrigger id="sst-doc-colaborador" aria-label="Colaborador">
                          <SelectValue
                            placeholder={colaboradores.isLoading ? 'Carregando…' : 'Selecione o colaborador'}
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {(colaboradores.data ?? []).map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.nome_completo}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="sst-doc-descricao">Descrição das atividades</Label>
                <Textarea
                  id="sst-doc-descricao"
                  rows={3}
                  value={form.descricao}
                  onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                />
              </div>

              <ListaSelecao
                titulo="Riscos do inventário (PGR)"
                vazio="Nenhum risco ambiental cadastrado — cadastre em SST → Riscos antes de emitir a OS."
                itens={(riscos.data ?? []).map((r) => ({
                  id: r.id,
                  rotulo: r.agente,
                  detalhe: [r.categoria, r.intensidade_concentracao].filter(Boolean).join(' · ') || undefined,
                }))}
                marcados={riscosMarcados}
                alternar={alternar(setRiscosMarcados)}
                testId="riscos-os"
              />

              <ListaSelecao
                titulo="EPIs obrigatórios"
                vazio="Nenhum EPI cadastrado — cadastre em SST → EPIs."
                itens={(epis.data ?? []).map((e) => ({
                  id: e.id,
                  rotulo: e.nome,
                  detalhe: e.ca ? `CA ${e.ca}` : undefined,
                }))}
                marcados={episMarcados}
                alternar={alternar(setEpisMarcados)}
                testId="epis-os"
              />

              <div>
                <Label htmlFor="sst-doc-medidas">Medidas de controle (uma por linha)</Label>
                <Textarea
                  id="sst-doc-medidas"
                  rows={3}
                  value={form.medidas}
                  onChange={(e) => setForm({ ...form, medidas: e.target.value })}
                  placeholder={'Uso obrigatório de cinto tipo paraquedista\nTreinamento NR-35 válido'}
                />
              </div>

              <div>
                <Label htmlFor="sst-doc-procedimentos">Procedimentos em caso de emergência</Label>
                <Textarea
                  id="sst-doc-procedimentos"
                  rows={2}
                  value={form.procedimentos}
                  onChange={(e) => setForm({ ...form, procedimentos: e.target.value })}
                />
              </div>
            </>
          ) : (
            <>
              <ListaSelecao
                titulo="Agentes nocivos avaliados"
                vazio="Nenhum risco ambiental cadastrado — cadastre em SST → Riscos antes de emitir o LTCAT."
                itens={(riscos.data ?? []).map((r) => ({
                  id: r.id,
                  rotulo: r.agente,
                  detalhe:
                    [r.categoria, r.limite_tolerancia && `LT ${r.limite_tolerancia}`, r.intensidade_concentracao]
                      .filter(Boolean)
                      .join(' · ') || undefined,
                }))}
                marcados={riscosMarcados}
                alternar={alternar(setRiscosMarcados)}
                testId="riscos-ltcat"
              />
              <div>
                <Label htmlFor="sst-doc-conclusao">Conclusão técnica</Label>
                <Textarea
                  id="sst-doc-conclusao"
                  rows={4}
                  value={form.conclusao}
                  onChange={(e) => setForm({ ...form, conclusao: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="sst-doc-responsavel-tipo">Categoria do responsável</Label>
                <Select
                  value={form.responsavel_tipo}
                  onValueChange={(v) => setForm({ ...form, responsavel_tipo: v as 'engenheiro' | 'medico' })}
                >
                  <SelectTrigger id="sst-doc-responsavel-tipo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="engenheiro">Engenheiro de Segurança do Trabalho</SelectItem>
                    <SelectItem value="medico">Médico do Trabalho</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sst-doc-responsavel">Responsável técnico</Label>
              <Input
                id="sst-doc-responsavel"
                value={form.responsavel_nome}
                onChange={(e) => setForm({ ...form, responsavel_nome: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="sst-doc-registro">Registro profissional</Label>
              <Input
                id="sst-doc-registro"
                value={form.responsavel_registro}
                onChange={(e) => setForm({ ...form, responsavel_registro: e.target.value })}
                placeholder="CREA / CRM"
              />
            </div>
          </div>

          {tipo === 'os' ? (
            <div>
              <Label htmlFor="sst-doc-responsavel-cargo">Cargo do responsável</Label>
              <Input
                id="sst-doc-responsavel-cargo"
                value={form.responsavel_cargo}
                onChange={(e) => setForm({ ...form, responsavel_cargo: e.target.value })}
                placeholder="Ex: Técnico de Segurança do Trabalho"
              />
            </div>
          ) : null}

          <Button className="w-full" onClick={handleGerar} disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Gerando PDF...
              </>
            ) : (
              'Gerar e assinar documento'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
