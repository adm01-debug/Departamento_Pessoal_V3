import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileCheck2, Loader2, Paperclip } from 'lucide-react';
import { useRegimentoEmPapel } from '@/hooks/useRegimentoEmPapel';
import { BUCKET, chave, type RegistroEmPapel } from '@/components/sst/regimentoEmPapelTipos';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { validateTablePayload } from '@/schemas/validate';
import { getDocumentSignedUrl, removeDocumentFile, uploadDocumentFile } from '@/services/documentUploadService';
import { loggerService } from '@/services/loggerService';
import { todayLocalISO } from '@/utils/dateLocal';
import { safeErrorMessage } from '@/utils/safeError';

const dia = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

interface RegimentoEmPapelProps {
  empresaId: string;
  documentoId: string;
  colaboradorId: string;
  nome: string;
  registro?: RegistroEmPapel;
  falhou: boolean;
}

/**
 * O RH guarda o regimento que a pessoa assinou em papel. Não é a assinatura dela: a pessoa continua
 * na lista de pendentes e pode assinar no portal. Corrigir um anexo é registrar de novo.
 */
export function RegimentoEmPapel({
  empresaId,
  documentoId,
  colaboradorId,
  nome,
  registro,
  falhou,
}: RegimentoEmPapelProps) {
  const queryClient = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [assinadoEm, setAssinadoEm] = useState(todayLocalISO());
  const [arquivo, setArquivo] = useState<File | null>(null);

  const registrar = useMutation({
    mutationFn: async (file: File) => {
      const anexo = await uploadDocumentFile(file, {
        bucket: BUCKET,
        empresaId,
        colaboradorId,
        categoria: 'regimento',
      });
      const { error } = await supabase.from('sst_regimento_papel').insert(
        validateTablePayload(
          'sst_regimento_papel',
          {
            empresa_id: empresaId,
            documento_id: documentoId,
            colaborador_id: colaboradorId,
            assinado_em: assinadoEm,
            anexo: anexo.storage_path,
          },
          'RegimentoEmPapel:sst_regimento_papel'
        )
      );
      if (error) {
        await removeDocumentFile(BUCKET, anexo.storage_path).catch((err) =>
          loggerService.error('Anexo do regimento ficou sem registro', { colaboradorId }, err as Error)
        );
        throw error;
      }
    },
    onSuccess: () => {
      toast.success('Assinatura em papel registrada');
      setAberto(false);
      setArquivo(null);
      void queryClient.invalidateQueries({ queryKey: chave(empresaId, documentoId) });
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Não foi possível registrar a assinatura em papel.')),
  });

  const abrirAnexo = async () => {
    try {
      window.open(await getDocumentSignedUrl(BUCKET, registro!.anexo, 300), '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(safeErrorMessage(err, 'Não foi possível abrir o anexo.'));
    }
  };

  if (falhou) return <span className="text-xs text-destructive">Não foi possível carregar</span>;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {registro && (
        <div className="text-xs">
          <div className="font-medium">Em papel, {dia(registro.assinado_em)}</div>
          <div className="text-muted-foreground">
            Registrado por {registro.quemRegistrou} em {new Date(registro.registrado_em).toLocaleDateString('pt-BR')}
          </div>
        </div>
      )}
      {registro && (
        <Button size="sm" variant="ghost" className="gap-1" onClick={abrirAnexo} aria-label={`Abrir anexo de ${nome}`}>
          <Paperclip className="h-3 w-3" /> Anexo
        </Button>
      )}
      <Button
        size="sm"
        variant="outline"
        className="gap-1"
        onClick={() => setAberto(true)}
        aria-label={`${registro ? 'Corrigir registro' : 'Registrar'} em papel de ${nome}`}
      >
        <FileCheck2 className="h-3 w-3" /> {registro ? 'Corrigir' : 'Registrar'}
      </Button>

      <Dialog open={aberto} onOpenChange={(v) => !registrar.isPending && setAberto(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Regimento assinado em papel</DialogTitle>
            <DialogDescription>
              Guarda a cópia assinada por {nome}. Não substitui a assinatura no portal, que só a própria pessoa faz.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor={`papel-data-${colaboradorId}`}>Data da assinatura</Label>
              <Input
                id={`papel-data-${colaboradorId}`}
                type="date"
                max={todayLocalISO()}
                value={assinadoEm}
                onChange={(e) => setAssinadoEm(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`papel-anexo-${colaboradorId}`}>Cópia assinada (PDF ou imagem)</Label>
              <Input
                id={`papel-anexo-${colaboradorId}`}
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="flex justify-end">
              <Button
                className="gap-2"
                disabled={!arquivo || !assinadoEm || registrar.isPending}
                onClick={() => arquivo && registrar.mutate(arquivo)}
              >
                {registrar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Registrar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
