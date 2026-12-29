import { useCallback, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ExternalLink, FileText, Loader2, RefreshCw, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/database.types';
import { documentosAdmissaoService } from '@/services/tabelas';
import { cn } from '@/lib/utils';

const BUCKET = 'documentos';
/** Mesmos limites da edge `admissao-publica` (o portal e o RH nao divergem). */
const MAX_BYTES = 10 * 1024 * 1024;
const EXTENSOES = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp']);

/** Rótulos dos tipos gravados pela edge `admissao-publica`. */
const TIPO_LABEL: Record<string, string> = {
  rg: 'RG ou CNH',
  cpf: 'CPF',
  residencia: 'Comprovante de residência',
  foto: 'Foto',
  ctps: 'Carteira de trabalho',
};

/**
 * O tipo vem de um INSERT do candidato (token público) e não é validado por
 * enum no banco: um valor como "constructor" cairia em Object.prototype e o
 * React abortaria o render. Só rótulos próprios do mapa são usados.
 */
function rotuloTipo(tipo: string | null | undefined): string {
  if (typeof tipo === 'string' && Object.prototype.hasOwnProperty.call(TIPO_LABEL, tipo)) {
    return TIPO_LABEL[tipo];
  }
  return typeof tipo === 'string' && tipo.trim() ? tipo : 'Documento';
}

function formatarTamanho(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

interface ArquivosAdmissaoListaProps {
  admissaoId: string;
  /**
   * Empresa da admissao. Quando presente, o RH pode anexar documento: o path
   * precisa comecar por ela (e o que as policies do bucket `documentos`
   * exigem) e a RPC `admissao_anexar_documento_rh` reconfere no servidor.
   */
  empresaId?: string | null;
}

/**
 * Anexos que o candidato enviou pelo portal público `/contratacao`.
 *
 * O arquivo vive no bucket privado `documentos`, no caminho
 * `admissao_<admissao_id>/<tipo>_<timestamp>.<ext>`, e é `documentos_admissao.url`
 * que guarda ESSE caminho — não uma URL. Por isso a abertura passa por
 * `createSignedUrl` (5 minutos), nunca por `getPublicUrl`.
 *
 * Esta lista é o elo que faltava: o registro sempre existiu, mas nenhuma tela o
 * consumia, então o RH validava o checklist sem conseguir ver o documento.
 */
export function ArquivosAdmissaoLista({ admissaoId, empresaId }: ArquivosAdmissaoListaProps) {
  const [abrindoId, setAbrindoId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [linkBloqueado, setLinkBloqueado] = useState<{ id: string; url: string } | null>(null);
  const [tipoEnvio, setTipoEnvio] = useState('rg');
  const [enviando, setEnviando] = useState(false);
  const inputArquivo = useRef<HTMLInputElement | null>(null);
  const queryClient = useQueryClient();

  const {
    data: arquivos = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['documentos-admissao', admissaoId],
    queryFn: () => documentosAdmissaoService.listar(admissaoId),
    enabled: Boolean(admissaoId),
    // O candidato pode enviar/trocar um documento enquanto o RH tem os detalhes
    // abertos: sem isso o cache de 5 minutos esconderia o envio novo.
    staleTime: 0,
    refetchOnMount: 'always',
    // O `queryClient` global desliga o refetch ao voltar para a aba; aqui ele é
    // justamente o gatilho mais barato para o RH ver o envio novo — mais um
    // intervalo curto enquanto os detalhes estão abertos.
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: 30_000,
  });

  const assinar = useCallback(async (arquivo: Tables<'documentos_admissao'>) => {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(arquivo.url, 300);
    if (error || !data?.signedUrl) throw error ?? new Error('URL assinada indisponível');
    return data.signedUrl;
  }, []);

  const abrir = useCallback(
    async (arquivo: Tables<'documentos_admissao'>) => {
      setErro(null);
      setLinkBloqueado(null);
      setAbrindoId(arquivo.id);
      // A aba precisa nascer no gesto do clique: depois do await o navegador não
      // considera mais ação do usuário e o pop-up é bloqueado sem erro visível.
      const janela = window.open('about:blank', '_blank');
      if (janela) janela.opener = null;
      try {
        const signedUrl = await assinar(arquivo);
        if (janela) {
          janela.location.replace(signedUrl);
        } else {
          setLinkBloqueado({ id: arquivo.id, url: signedUrl });
          setErro('O navegador bloqueou a nova aba. Use o link "Abrir arquivo".');
        }
      } catch {
        janela?.close();
        setErro('Não foi possível abrir o arquivo. Tente novamente.');
      } finally {
        setAbrindoId(null);
      }
    },
    [assinar]
  );

  // A URL assinada vale 5 minutos: reabrir o link antigo dá erro do Storage. O
  // "Novo link" assina outra na mesma linha, sem depender de pop-up liberado.
  const renovarLink = useCallback(
    async (arquivo: Tables<'documentos_admissao'>) => {
      setErro(null);
      setAbrindoId(arquivo.id);
      try {
        const signedUrl = await assinar(arquivo);
        setLinkBloqueado({ id: arquivo.id, url: signedUrl });
      } catch {
        setErro('Não foi possível gerar um novo link. Tente novamente.');
      } finally {
        setAbrindoId(null);
      }
    },
    [assinar]
  );

  // Documento que chega por e-mail, WhatsApp ou presencial: o candidato não tem
  // sessão e o RH não tinha por onde gravar. Usa o MESMO formato de path do
  // portal (`<empresa_id>/admissao/<admissao_id>/...`), gravado por RPC que
  // confere a empresa no servidor.
  const enviarArquivo = useCallback(
    async (file: File) => {
      if (!empresaId) return;
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      if (!EXTENSOES.has(ext)) {
        toast.error('Formato não aceito (pdf, jpg, png, webp).');
        return;
      }
      if (file.size > MAX_BYTES) {
        toast.error('Arquivo maior que 10 MB.');
        return;
      }
      setEnviando(true);
      const path = `${empresaId}/admissao/${admissaoId}/${tipoEnvio}_${Date.now()}.${ext}`;
      let gravado = false;
      try {
        const { error: upErr } = await supabase.storage
          .from(BUCKET)
          .upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false });
        if (upErr) throw upErr;
        gravado = true;
        const { error: rpcErr } = await supabase.rpc('admissao_anexar_documento_rh', {
          _admissao_id: admissaoId,
          _tipo: tipoEnvio,
          _nome_arquivo: file.name,
          _url: path,
          _tamanho_bytes: file.size,
        });
        if (rpcErr) throw rpcErr;
        toast.success('Documento anexado.');
        await queryClient.invalidateQueries({ queryKey: ['documentos-admissao', admissaoId] });
      } catch {
        // Sem o registro o objeto fica orfao e ninguem o acha pela tela: desfaz.
        if (gravado) await supabase.storage.from(BUCKET).remove([path]);
        toast.error('Não foi possível anexar o documento.');
      } finally {
        setEnviando(false);
        if (inputArquivo.current) inputArquivo.current.value = '';
      }
    },
    [admissaoId, empresaId, tipoEnvio, queryClient]
  );

  const seletorEnvio = empresaId ? (
    <div className="flex items-center gap-1 px-2 pb-1">
      <Select value={tipoEnvio} onValueChange={setTipoEnvio}>
        <SelectTrigger
          className="w-auto gap-1 rounded-lg border-dashed px-2 text-[11px]"
          className="h-7 w-auto gap-1 rounded-lg border-dashed px-2 text-caption"
          aria-label="Tipo do documento"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(TIPO_LABEL).map(([valor, rotulo]) => (
            <SelectItem key={valor} value={valor}>
              {rotulo}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <input
        ref={inputArquivo}
        type="file"
        className="hidden"
        accept=".pdf,.jpg,.jpeg,.png,.webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void enviarArquivo(file);
        }}
      />
      <Button
        variant="outline"
        size="sm"
        className="gap-1 rounded-lg px-2 text-[11px]"
        className="h-7 gap-1 rounded-lg px-2 text-caption"
        disabled={enviando}
        onClick={() => inputArquivo.current?.click()}
      >
        {enviando ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
        Anexar do RH
      </Button>
    </div>
  ) : null;

  // Envio novo do mesmo tipo não apaga o anterior: a migration
  // 20261126140000 fecha a versão antiga em `substituido_em` (trigger BEFORE
  // INSERT). O RH precisa continuar conseguindo abrir o histórico, então a
  // lista mostra vigentes primeiro e o antigo fica marcado e esmaecido.
  const ordenados = [...arquivos].sort((a, b) => {
    const av = a.substituido_em ? 1 : 0;
    const bv = b.substituido_em ? 1 : 0;
    return av - bv;
  });

  if (isLoading) {
    return (
      <p className="flex items-center gap-1.5 px-2 py-1 text-xs text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" /> Carregando anexos…
      </p>
    );
  }

  if (isError) {
    return (
      <div className="space-y-1 px-2 py-1">
        <p className="flex items-center gap-1 text-xs text-destructive-vivid">
          <AlertCircle className="h-3 w-3" /> Não foi possível carregar os anexos.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="gap-1 rounded-lg px-2 text-[11px]"
          className="h-7 gap-1 rounded-lg px-2 text-caption"
          onClick={() => void refetch()}
        >
          Tentar de novo
        </Button>
      </div>
    );
  }

  if (arquivos.length === 0) {
    return (
      <div className="space-y-1">
        <p className="px-2 py-1 text-xs italic text-muted-foreground">Nenhum arquivo enviado pelo candidato ainda.</p>
        {seletorEnvio}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <ul className="divide-y divide-border">
        {ordenados.map((arquivo) => {
          const tamanho = formatarTamanho(arquivo.tamanho_bytes);
          const substituido = Boolean(arquivo.substituido_em);
          return (
            <li key={arquivo.id} className={cn('flex items-center gap-2 px-2 py-1', substituido && 'opacity-60')}>
              <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs text-foreground">
                  {rotuloTipo(arquivo.tipo)}
                  {substituido ? (
                    <span className="ml-2 text-caption text-muted-foreground">substituído</span>
                  ) : (
                    arquivo.validado && <span className="ml-2 text-success">validado</span>
                  )}
                </p>
                <p className="truncate text-caption text-muted-foreground">
                  {arquivo.nome_arquivo}
                  {tamanho && ` · ${tamanho}`}
                </p>
              </div>
              {linkBloqueado?.id === arquivo.id ? (
                <div className="flex shrink-0 items-center gap-1">
                  <a
                    href={linkBloqueado.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg px-2 text-[11px] font-medium leading-7 text-primary underline"
                    className="h-7 rounded-lg px-2 text-caption font-medium leading-7 text-primary underline"
                  >
                    Abrir arquivo
                  </a>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="shrink-0 gap-1 rounded-lg px-2 text-[11px]"
                    className="h-7 shrink-0 gap-1 rounded-lg px-2 text-caption"
                    disabled={abrindoId === arquivo.id}
                    onClick={() => void renovarLink(arquivo)}
                  >
                    {abrindoId === arquivo.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    Novo link
                  </Button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(' shrink-0 gap-1 rounded-lg px-2 text-[11px]')}
                  className={cn('h-7 shrink-0 gap-1 rounded-lg px-2 text-caption')}
                  disabled={abrindoId === arquivo.id}
                  onClick={() => void abrir(arquivo)}
                >
                  {abrindoId === arquivo.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <ExternalLink className="h-3 w-3" />
                  )}
                  Abrir
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {erro && (
        <p className="flex items-center gap-1 px-2 text-caption text-destructive-vivid">
          <AlertCircle className="h-3 w-3" /> {erro}
        </p>
      )}
      {seletorEnvio}
    </div>
  );
}
