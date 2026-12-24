import { useId, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Spinner } from '@/components/ui/spinner';
import { Plus, Trash2, FileText, ExternalLink, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { useDocumentos } from '@/hooks/useDocumentos';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { safeHref } from '@/utils/safeUrl';
import { safeErrorMessage } from '@/utils/safeError';
import { loggerService } from '@/services/loggerService';
import { useEmpresas } from '@/hooks/useEmpresas';
import { FileUploadField } from './documentos/FileUploadField';
import { uploadDocumentFile, removeDocumentFile, resolveDocumentUrl } from '@/services/documentUploadService';
import { dataLocal, todayLocalISO } from '@/utils/dateLocal';

const BUCKET = 'documentos';

export function ColaboradorDocuments({ colaboradorId }: { colaboradorId: string }) {
  const uid = useId().replace(/:/g, ''); // QA 254c (UI-22)
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo5 = useId();
  const idCampo4 = useId();

  const { documentos, isLoading, criarDocumento, excluirDocumento } = useDocumentos(colaboradorId);
  const { empresaAtualId } = useEmpresas();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    nome: '',
    tipo: 'Outros',
    url: '',
    observacoes: '',
    data_validade: '',
  });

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

  const handleSubmit = async () => {
    if (!form.nome) {
      toast.error('Nome do documento é obrigatório');
      return;
    }
    if (file && !empresaAtualId) {
      toast.error('Selecione uma empresa antes de enviar o arquivo.');
      return;
    }

    let enviado: Awaited<ReturnType<typeof uploadDocumentFile>> | null = null;
    try {
      if (file && empresaAtualId) {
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
      setFile(null);
      setForm({ nome: '', tipo: 'Outros', url: '', observacoes: '', data_validade: '' });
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

  const handleAbrir = async (doc: { storage_path?: string | null; url?: string | null }) => {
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-display font-bold">Gestão de Documentos Digitais</h3>
          <p className="text-sm text-muted-foreground">Repositório central de arquivos e contratos do colaborador</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-xl shadow-glow">
              <Plus className="h-4 w-4 mr-2" /> Novo Documento
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
          <DialogContent size="sm" className="rounded-2xl">
            <DialogHeader>
              <DialogTitle>Adicionar Novo Documento</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor={idCampo1}>Nome do Documento *</Label>
                <Input
                  placeholder="Ex: Contrato de Trabalho 2024"
                  value={form.nome}
                  onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                  className="rounded-xl"
                  id={idCampo1}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={idCampo2}>Tipo de Documento</Label>
                <Select value={form.tipo} onValueChange={(v) => setForm((f) => ({ ...f, tipo: v }))}>
                  <SelectTrigger className="rounded-xl" id={idCampo2}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {TIPOS.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor={idCampo3}>Data de Validade (opcional)</Label>
                <Input
                  type="date"
                  value={form.data_validade}
                  onChange={(e) => setForm((f) => ({ ...f, data_validade: e.target.value }))}
                  className="rounded-xl"
                  id={idCampo3}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={idCampo5}>Arquivo (opcional)</Label>
                <FileUploadField
                  id={idCampo5}
                  file={file}
                  onFileChange={setFile}
                  uploading={uploading}
                  disabled={criarDocumento.isPending}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={idCampo4}>Observações</Label>
                <Input
                  placeholder="Notas internas..."
                  value={form.observacoes}
                  onChange={(e) => setForm((f) => ({ ...f, observacoes: e.target.value }))}
                  className="rounded-xl"
                  id={idCampo4}
                />
              </div>
            </div>
            <Button onClick={handleSubmit} className="w-full rounded-xl" disabled={criarDocumento.isPending}>
              {criarDocumento.isPending ? <Spinner className="mr-2" /> : <Shield className="h-4 w-4 mr-2" />}
              Salvar Documento com Segurança
            </Button>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="border rounded-2xl overflow-hidden shadow-xs">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead className="font-display pl-6">Documento</TableHead>
              <TableHead className="font-display">Tipo</TableHead>
              <TableHead className="font-display">Upload em</TableHead>
              <TableHead className="font-display">Validade</TableHead>
              <TableHead className="w-[100px] text-right pr-6">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center">
                  <Spinner />
                </TableCell>
              </TableRow>
            ) : documentos.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-muted-foreground font-body italic">
                  Nenhum documento anexado.
                </TableCell>
              </TableRow>
            ) : (
              documentos.map((doc) => (
                <TableRow key={doc.id} className="group transition-colors hover:bg-muted/10">
                  <TableCell className="pl-6">
                  <TableCell className=" pl-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <FileText className="h-5 w-5 text-primary" />
                      </div>
                      <span className="font-bold text-sm">{doc.nome}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="rounded-full bg-muted/30 font-body text-overline ">
                      {doc.tipo}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {format(new Date(doc.created_at), 'dd/MM/yyyy', { locale: ptBR })}
                  </TableCell>
                  <TableCell className="text-xs">
                    {doc.data_validade ? (
                      <span
                        className={
                          doc.data_validade < todayLocalISO() ? 'text-destructive font-bold' : 'text-success font-bold'
                        }
                      >
                        {format(dataLocal(doc.data_validade), 'dd/MM/yyyy', { locale: ptBR })}
                      </span>
                    ) : (
                      <span className="text-muted-foreground opacity-50">—</span>
                    )}
                  </TableCell>
                  <TableCell className="pr-6 text-right">
                    <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {(doc.storage_path || doc.url) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Abrir em nova aba"
                          className="h-8 w-8 rounded-lg hover:bg-info/10 text-info"
                          onClick={() => handleAbrir(doc)}
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      )}
                      <ConfirmDialog
                        trigger={
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Excluir"
                            className="h-8 w-8 rounded-lg hover:bg-destructive/10 text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        }
                        titulo="Excluir este documento?"
                        descricao="O arquivo é apagado do armazenamento e deixa de aparecer na lista de documentos. Não há como desfazer."
                        onConfirm={() => handleExcluir(doc)}
                        pendente={excluirDocumento.isPending}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
