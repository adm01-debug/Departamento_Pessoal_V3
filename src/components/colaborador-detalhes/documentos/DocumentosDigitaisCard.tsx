import { useId, useState } from 'react';
import { motion } from 'framer-motion';
import { Paperclip, Plus, Trash2, ExternalLink, Shield } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AnimatedCascadeDialog } from '@/components/ui/animated-cascade-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Spinner } from '@/components/ui/spinner';
import { toast } from 'sonner';
import { useDocumentos } from '@/hooks';
import { useEmpresas } from '@/hooks/useEmpresas';
import { safeHref } from '@/utils/safeUrl';
import { safeErrorMessage } from '@/utils/safeError';
import { loggerService } from '@/services/loggerService';
import { FileUploadField } from './FileUploadField';
import { uploadDocumentFile, removeDocumentFile, resolveDocumentUrl } from '@/services/documentUploadService';

const BUCKET = 'documentos';
import { cardVariants } from '@/components/dashboard/MetricCard';
import { FileTypeIcon } from './FileTypeIcon';
import { dataLocalDoEvento } from '../historico/eventDate';

const MotionCard = motion.create(Card);

const TIPOS = [
  'Contrato de Trabalho',
  'Aditivo Contratual',
  'Acordo de Confidencialidade',
  'Vale Transporte',
  'Vale Refeição',
  'Exame Médico (ASO)',
  'EPI',
  'Treinamento',
  'Outros',
];

/** Painel compacto de "Gestão de Documentos Digitais" — mesmos dados/mutations
 * de ColaboradorDocuments (useDocumentos, mesma query key), reconstruído em
 * layout denso pra ficar logo abaixo de "Documentos Pessoais" na coluna
 * esquerda do dashboard de "Documentos & Compliance".
 *
 * O arquivo vai para o bucket privado `documentos` e só o `storage_path`
 * fica salvo — a URL de leitura é assinada na hora de abrir, então não existe
 * link permanente para documento de colaborador. As colunas que faltavam
 * (storage_path/nome_arquivo/tamanho/mime_type) e as policies do bucket foram
 * aplicadas em produção em 17/11/2026; linha antiga com `url` continua
 * abrindo pelo caminho legado (ver `resolveDocumentUrl`). */
export function DocumentosDigitaisCard({ colaboradorId }: { colaboradorId: string }) {
  const uid = useId().replace(/:/g, ''); // QA 254c (UI-22)
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo5 = useId();
  const idCampo4 = useId();

  const { documentos, isLoading, criarDocumento, excluirDocumento } = useDocumentos(colaboradorId);
  const { empresaAtualId } = useEmpresas();
  // Meia-noite local: comparar com `new Date()` (agora) marcava como vencido
  // o documento que vence hoje a partir do primeiro minuto do dia.
  const hojeLocal = new Date();
  hojeLocal.setHours(0, 0, 0, 0);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ nome: '', tipo: 'Outros', observacoes: '', data_validade: '', url: '' });
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const resetForm = () => {
    setFile(null);
    setForm({ nome: '', tipo: 'Outros', observacoes: '', data_validade: '', url: '' });
  };

  const handleSubmit = async () => {
    if (!form.nome) {
      toast.error('Nome do documento é obrigatório');
      return;
    }
    if (!empresaAtualId) {
      toast.error('Empresa não identificada.');
      return;
    }

    let enviado: Awaited<ReturnType<typeof uploadDocumentFile>> | null = null;
    try {
      if (file) {
        setUploading(true);
        enviado = await uploadDocumentFile(file, {
          bucket: BUCKET,
          empresaId: empresaAtualId,
          colaboradorId,
          categoria: 'documentos-digitais',
        });
        setUploading(false);
      }

      await criarDocumento.mutateAsync({
        ...form,
        data_validade: form.data_validade.trim() === '' ? null : form.data_validade,
        colaborador_id: colaboradorId,
        ...(enviado
          ? {
              storage_path: enviado.storage_path,
              nome_arquivo: enviado.nome_arquivo,
              tamanho: enviado.tamanho,
              mime_type: enviado.mime_type,
            }
          : {}),
      });
      setOpen(false);
      resetForm();
    } catch (e) {
      setUploading(false);
      // Arquivo subiu e a linha nao entrou: sem rollback o objeto fica orfao.
      if (enviado) {
        const pathOrfao = enviado.storage_path;
        await removeDocumentFile(BUCKET, pathOrfao).catch((errOrfao) => {
          loggerService.error(
            'STORAGE_ORFAO: rollback do upload falhou',
            { bucket: BUCKET, path: pathOrfao, erro: safeErrorMessage(errOrfao) },
            errOrfao instanceof Error ? errOrfao : new Error(String(errOrfao))
          );
        });
      }
      toast.error(safeErrorMessage(e, 'Erro ao salvar documento.'));
    }
  };

  const handleAbrir = async (doc: { storage_path?: string | null; url: string | null }) => {
    try {
      const url = await resolveDocumentUrl({ storage_path: doc.storage_path, url: doc.url }, BUCKET);
      if (!url) {
        toast.error('Arquivo não encontrado.');
        return;
      }
      window.open(safeHref(url), '_blank', 'noopener');
    } catch (e) {
      toast.error(safeErrorMessage(e, 'Não foi possível abrir o arquivo.'));
    }
  };

  const handleExcluir = async (doc: { id: string; storage_path?: string | null }) => {
    try {
      // Arquivo primeiro: Storage recusou, a linha fica — melhor documento
      // visivel que objeto orfao com PII.
      if (doc.storage_path) await removeDocumentFile(BUCKET, doc.storage_path);
      await excluirDocumento.mutateAsync(doc.id);
    } catch (e) {
      toast.error(safeErrorMessage(e, 'Erro ao excluir documento.'));
    }
  };

  return (
    <MotionCard
      custom={1}
      initial="hidden"
      animate="visible"
      variants={cardVariants}
      className="border border-border rounded-2xl shadow-elevated h-[300px] flex flex-col"
    >
      <CardContent className="p-4 flex-1 flex flex-col min-h-0">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-start gap-2.5">
            <Paperclip className="h-5 w-5 text-info mt-0.5" />
            <div>
              <p className="text-sm font-display font-medium">Gestão de Documentos Digitais</p>
              <p className="text-caption text-muted-foreground mt-0.5">
                Repositório central de arquivos e contratos do colaborador
              </p>
            </div>
          </div>
          <Button size="sm" className="px-3 text-[11px] shrink-0" onClick={() => setOpen(true)}>
          <Button size="sm" className="h-7 px-3 text-control shrink-0" onClick={() => setOpen(true)}>
            <Plus className="mr-1 h-3 w-3" />
            Novo documento
          </Button>
        </div>

        <AnimatedCascadeDialog
          open={open}
          onOpenChange={setOpen}
          title="Adicionar Novo Documento"
          titleIcon={Paperclip}
          emptyMessage=""
          items={[
            <div key="nome" className="space-y-1">
              <Label htmlFor={idCampo1}>Nome do Documento *</Label>
              <Input
                placeholder="Ex: Contrato de Trabalho 2024"
                value={form.nome}
                onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                id={idCampo1}
              />
            </div>,
            <div key="tipo" className="space-y-1">
              <Label htmlFor={idCampo2}>Tipo de Documento</Label>
              <Select value={form.tipo} onValueChange={(v) => setForm((f) => ({ ...f, tipo: v }))}>
                <SelectTrigger id={idCampo2}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>,
            <div key="validade" className="space-y-1">
              <Label htmlFor={idCampo3}>Data de Validade (opcional)</Label>
              <Input
                type="date"
                value={form.data_validade}
                onChange={(e) => setForm((f) => ({ ...f, data_validade: e.target.value }))}
                id={idCampo3}
              />
            </div>,
            <div key="arquivo" className="space-y-1">
              <Label htmlFor={idCampo5}>Arquivo (opcional)</Label>
              <FileUploadField
                id={idCampo5}
                file={file}
                onFileChange={setFile}
                uploading={uploading}
                disabled={criarDocumento.isPending}
              />
            </div>,
            <div key="observacoes" className="space-y-1">
              <Label htmlFor={idCampo4}>Observações</Label>
              <Input
                placeholder="Notas internas..."
                value={form.observacoes}
                onChange={(e) => setForm((f) => ({ ...f, observacoes: e.target.value }))}
                id={idCampo4}
              />
            </div>,
            <div key="salvar" className="flex justify-end pt-1">
              <Button size="sm" className="rounded-lg px-4" onClick={handleSubmit} disabled={criarDocumento.isPending}>
                {criarDocumento.isPending ? (
                  <Spinner className="mr-1.5 h-3.5 w-3.5" />
                ) : (
                  <Shield className="h-3.5 w-3.5 mr-1.5" />
                )}
                Salvar Documento com Segurança
              </Button>
            </div>,
          ]}
        />

        {isLoading ? (
          <div className="flex justify-center py-4">
            <Spinner />
          </div>
        ) : !documentos.length ? (
          <p className="text-xs text-muted-foreground py-1">Nenhum documento anexado.</p>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-2 text-[11px] font-medium">Documento</TableHead>
                  <TableHead className="px-2 text-[11px] font-medium text-center">Tipo</TableHead>
                  <TableHead className="px-2 text-[11px] font-medium text-center">Upload em</TableHead>
                  <TableHead className="px-2 text-[11px] font-medium text-center">Validade</TableHead>
                  <TableHead className="px-2 text-[11px] font-medium text-right">Ações</TableHead>
                  <TableHead className="h-8 px-2 text-overline font-medium">Documento</TableHead>
                  <TableHead className="h-8 px-2 text-overline font-medium text-center">Tipo</TableHead>
                  <TableHead className="h-8 px-2 text-overline font-medium text-center">Upload em</TableHead>
                  <TableHead className="h-8 px-2 text-overline font-medium text-center">Validade</TableHead>
                  <TableHead className="h-8 px-2 text-overline font-medium text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documentos.map((doc) => (
                  <TableRow key={doc.id} className="group border-border">
                    <TableCell className="px-2 py-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileTypeIcon url={doc.url} tipo={doc.tipo} className="h-5 w-5 shrink-0" />
                        <span className="text-xs font-medium truncate">{doc.nome}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-2 py-2.5 text-center">
                      <Badge variant="outline" size="sm" className="uppercase">
                        {doc.tipo}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-2 py-2.5 text-xs text-muted-foreground text-center">
                      {dataLocalDoEvento(doc.created_at).toLocaleDateString('pt-BR')}
                    </TableCell>
                    <TableCell className="px-2 py-2.5 text-xs text-center">
                      {doc.data_validade ? (
                        <span
                          className={
                            dataLocalDoEvento(doc.data_validade) < hojeLocal
                              ? 'text-destructive font-medium'
                              : 'text-success font-medium'
                          }
                        >
                          {dataLocalDoEvento(doc.data_validade).toLocaleDateString('pt-BR')}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="px-2 py-2.5 text-right">
                      <div className="flex justify-end gap-0.5">
                        {(doc.storage_path || doc.url) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-6"
                            aria-label="Abrir em nova aba"
                            onClick={() => handleAbrir(doc)}
                          >
                            <ExternalLink className="h-3.5 w-3.5 text-info" />
                          </Button>
                        )}
                        <ConfirmDialog
                          trigger={
                            <Button variant="ghost" size="icon" className="w-6" aria-label="Excluir">
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          }
                          titulo="Excluir este documento?"
                          descricao="O arquivo é apagado do armazenamento e deixa de aparecer na lista. Não há como desfazer."
                          onConfirm={() => handleExcluir(doc)}
                          pendente={excluirDocumento.isPending}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </MotionCard>
  );
}
