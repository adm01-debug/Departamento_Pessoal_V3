import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileText, AlertTriangle, Loader2, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresa } from '@/contexts';
import { safeHref } from '@/utils/safeUrl';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import {
  BUCKET_SST_PROGRAMAS,
  TIPOS_PROGRAMA_SST,
  useSstProgramas,
  type TipoProgramaSst,
} from '@/hooks/useSstProgramas';
import { todayLocalISO } from '@/utils/dateLocal';
import { toast } from 'sonner';

interface FormPrograma {
  tipo: TipoProgramaSst;
  titulo: string;
  data_emissao: string;
  data_validade: string;
  responsavel_tecnico: string;
  registro_profissional: string;
  versao: string;
}

const formVazio = (): FormPrograma => ({
  tipo: 'PCMSO',
  titulo: '',
  data_emissao: todayLocalISO(),
  data_validade: '',
  responsavel_tecnico: '',
  registro_profissional: '',
  versao: '1',
});

/** Nome de arquivo seguro no bucket (sem acento/espaço/barra). */
const nomeArquivoSeguro = (nome: string) =>
  nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_');

export function SSTProgramasTab() {
  const { empresaAtual } = useEmpresa();
  const { programas, isLoading, error, refetch, criar, atualizar, excluir, isCreating, isUpdating, isDeleting } =
    useSstProgramas();

  const [open, setOpen] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);
  const [form, setForm] = useState<FormPrograma>(formVazio());
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [enviandoArquivo, setEnviandoArquivo] = useState(false);

  const abrirNovo = () => {
    setEditandoId(null);
    setForm(formVazio());
    setArquivo(null);
    setOpen(true);
  };

  const abrirEdicao = (p: (typeof programas)[number]) => {
    setEditandoId(p.id);
    setForm({
      tipo: (TIPOS_PROGRAMA_SST as readonly string[]).includes(p.tipo) ? (p.tipo as TipoProgramaSst) : 'PCMSO',
      titulo: p.titulo,
      data_emissao: p.data_emissao,
      data_validade: p.data_validade,
      responsavel_tecnico: p.responsavel_tecnico ?? '',
      registro_profissional: p.registro_profissional ?? '',
      versao: String(p.versao ?? 1),
    });
    setArquivo(null);
    setOpen(true);
  };

  /** Sobe no bucket que as policies de `20260717194148` já liberam e devolve a chave. */
  const enviarArquivo = async (file: File): Promise<string> => {
    const path = `${empresaAtual!.id}/${form.tipo.toLowerCase()}/${Date.now()}-${nomeArquivoSeguro(file.name)}`;
    const { error: upErr } = await supabase.storage
      .from(BUCKET_SST_PROGRAMAS)
      .upload(path, file, { contentType: file.type || 'application/pdf' });
    if (upErr) throw upErr;
    return path;
  };

  const salvar = async () => {
    if (!form.titulo.trim() || !form.data_validade) {
      toast.error('Informe o título e a data de validade');
      return;
    }
    let arquivoUrl: string | undefined;
    try {
      if (arquivo) {
        setEnviandoArquivo(true);
        arquivoUrl = await enviarArquivo(arquivo);
      }
      const payload = {
        tipo: form.tipo,
        titulo: form.titulo.trim(),
        data_emissao: form.data_emissao,
        data_validade: form.data_validade,
        responsavel_tecnico: form.responsavel_tecnico || null,
        registro_profissional: form.registro_profissional || null,
        versao: Number(form.versao) || 1,
        ...(arquivoUrl ? { arquivo_url: arquivoUrl } : {}),
      };
      if (editandoId) {
        await atualizar({ id: editandoId, data: payload });
      } else {
        await criar({ ...payload, arquivo_url: arquivoUrl ?? null, status: 'vigente', metadata: {} });
      }
      setOpen(false);
    } catch (e) {
      // O hook já avisa o erro do banco; aqui só o upload, que o hook não vê.
      if (arquivo && !arquivoUrl) toast.error('Falha ao enviar o arquivo do programa');
      void e;
    } finally {
      setEnviandoArquivo(false);
    }
  };

  const confirmarExclusao = async () => {
    if (!excluindoId) return;
    try {
      await excluir(excluindoId);
    } finally {
      setExcluindoId(null);
    }
  };

  const getSigla = (tipo: string) => {
    switch (tipo) {
      case 'PGR':
        return 'PGR';
      case 'PCMSO':
        return 'PCMSO';
      case 'LTCAT':
        return 'LTCAT';
      case 'PPP':
        return 'PPP';
      default:
        return tipo;
    }
  };

  const getNR = (tipo: string) => {
    switch (tipo) {
      case 'PGR':
        return 'NR-1/9';
      case 'PCMSO':
        return 'NR-7';
      case 'LTCAT':
        return 'NR-15';
      default:
        return 'NR-SST';
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-display font-semibold text-sm">Programas e laudos</p>
          <p className="text-[11px] text-muted-foreground font-body">
            PCMSO, LTCAT e PPP normalmente vêm de clínica ou engenheiro externo — registre o laudo aqui.
          </p>
        </div>
        <Button size="sm" onClick={abrirNovo} data-testid="sst-programa-novo">
          <Plus className="h-4 w-4 mr-1.5" />
          Registrar programa
        </Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          <div className="col-span-full flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : error ? (
          <div className="col-span-full">
            <EstadoErroConsulta
              data-testid="sst-programas-erro"
              titulo="Não foi possível carregar os programas"
              descricao="Os laudos não chegaram. Isto não significa que a empresa não tenha programa vigente."
              onTentarNovamente={() => void refetch()}
            />
          </div>
        ) : programas.length === 0 ? (
          <div className="col-span-full text-center py-12 text-muted-foreground font-body">
            Nenhum programa ou laudo cadastrado.
          </div>
        ) : (
          programas.map((prog, i) => (
            <motion.div
              key={prog.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
            >
              <Card className="border-border/30 rounded-2xl hover:shadow-elevated transition-all overflow-hidden">
                <div className="h-[2px] bg-gradient-to-r from-success to-info" />
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="p-2 rounded-xl bg-gradient-to-br from-success to-info">
                      <FileText className="h-4 w-4 text-primary-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-display font-bold text-sm">{getSigla(prog.tipo)}</p>
                        <Badge variant="outline" className="text-[10px] font-body">
                          {getNR(prog.tipo)}
                        </Badge>
                      </div>
                      <p className="text-[10px] text-muted-foreground font-body truncate">{prog.titulo}</p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[10px] font-body">
                      <span className="text-muted-foreground">Vencimento:</span>
                      <span className="font-medium">{new Date(prog.data_validade).toLocaleDateString('pt-BR')}</span>
                    </div>
                    <div className="flex justify-between text-[10px] font-body">
                      <span className="text-muted-foreground">Responsável:</span>
                      <span className="font-medium truncate max-w-[120px]">{prog.responsavel_tecnico || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between text-[10px] font-body">
                      <span className="text-muted-foreground">Status:</span>
                      <Badge
                        className={cn(
                          'border-0 text-[9px]',
                          new Date(prog.data_validade) < new Date()
                            ? 'bg-destructive/15 text-destructive'
                            : 'bg-success/15 text-success'
                        )}
                      >
                        {new Date(prog.data_validade) < new Date() ? 'Vencido' : 'Vigente'}
                      </Badge>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-border/20 flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 text-[10px] h-7 rounded-lg font-body"
                      onClick={() => prog.arquivo_url && window.open(safeHref(prog.arquivo_url), '_blank', 'noopener')}
                    >
                      Visualizar
                    </Button>
                    {prog.gerado_por ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled
                        className="text-[10px] h-7 rounded-lg font-body text-muted-foreground"
                        title="Laudo gerado pelo próprio sistema: não é editável nem excluível, por rastreabilidade."
                      >
                        Gerado pelo sistema
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-[10px] h-7 rounded-lg font-body"
                          aria-label={`Editar ${prog.titulo}`}
                          onClick={() => abrirEdicao(prog)}
                        >
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-[10px] h-7 rounded-lg font-body text-destructive"
                          aria-label={`Excluir ${prog.titulo}`}
                          onClick={() => setExcluindoId(prog.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))
        )}
      </div>

      {/* Risk Matrix */}
      <Card className="rounded-2xl border-border/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-display flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" />
            Matriz de Risco (Probabilidade × Severidade)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-body">
              <thead>
                <tr>
                  <th className="p-2 text-left text-muted-foreground">Prob. \ Sev.</th>
                  {['Insignificante', 'Menor', 'Moderada', 'Maior', 'Catastrófica'].map((s) => (
                    <th key={s} className="p-2 text-center text-muted-foreground">
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {['Muito Alta', 'Alta', 'Média', 'Baixa', 'Muito Baixa'].map((prob, pi) => (
                  <tr key={prob}>
                    <td className="p-2 font-medium">{prob}</td>
                    {[5, 4, 3, 2, 1].map((sev, si) => {
                      const score = (5 - pi) * sev;
                      const bg =
                        score >= 20
                          ? 'bg-destructive/20 text-destructive'
                          : score >= 12
                            ? 'bg-warning/20 text-warning'
                            : score >= 6
                              ? 'bg-info/20 text-info'
                              : 'bg-success/20 text-success';
                      return (
                        <td key={si} className="p-1 text-center">
                          <div className={cn('rounded-lg p-1.5 font-semibold', bg)}>{score}</div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-4 mt-3 text-[10px] font-body">
            <span className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-destructive/20" />
              Intolerável (≥20)
            </span>
            <span className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-warning/20" />
              Substancial (12-19)
            </span>
            <span className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-info/20" />
              Moderado (6-11)
            </span>
            <span className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-success/20" />
              Trivial (1-5)
            </span>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editandoId ? 'Editar programa' : 'Registrar programa'}</DialogTitle>
            <DialogDescription>
              Use para laudos emitidos fora do sistema (PCMSO, LTCAT, PPP, PGR). Os gerados aqui aparecem como
              "Gerado pelo sistema" e não são editáveis.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="prog-tipo">Tipo</Label>
                <Select value={form.tipo} onValueChange={(v) => setForm((f) => ({ ...f, tipo: v as TipoProgramaSst }))}>
                  <SelectTrigger id="prog-tipo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS_PROGRAMA_SST.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="prog-versao">Versão</Label>
                <Input
                  id="prog-versao"
                  type="number"
                  min={1}
                  value={form.versao}
                  onChange={(e) => setForm((f) => ({ ...f, versao: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="prog-titulo">Título</Label>
              <Input
                id="prog-titulo"
                value={form.titulo}
                maxLength={200}
                onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
                placeholder="Ex.: PCMSO 2026 — unidade Matriz"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="prog-emissao">Emissão</Label>
                <Input
                  id="prog-emissao"
                  type="date"
                  value={form.data_emissao}
                  onChange={(e) => setForm((f) => ({ ...f, data_emissao: e.target.value }))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="prog-validade">Validade</Label>
                <Input
                  id="prog-validade"
                  type="date"
                  value={form.data_validade}
                  onChange={(e) => setForm((f) => ({ ...f, data_validade: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="prog-responsavel">Responsável técnico</Label>
                <Input
                  id="prog-responsavel"
                  value={form.responsavel_tecnico}
                  maxLength={150}
                  onChange={(e) => setForm((f) => ({ ...f, responsavel_tecnico: e.target.value }))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="prog-registro">Registro profissional</Label>
                <Input
                  id="prog-registro"
                  value={form.registro_profissional}
                  maxLength={50}
                  onChange={(e) => setForm((f) => ({ ...f, registro_profissional: e.target.value }))}
                  placeholder="CRM / CREA"
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="prog-arquivo">Arquivo (PDF)</Label>
              <Input
                id="prog-arquivo"
                type="file"
                accept="application/pdf,image/*"
                onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
              />
              <p className="text-[10px] text-muted-foreground font-body flex items-center gap-1">
                <Upload className="h-3 w-3" /> Sem arquivo novo, o anterior é mantido.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => void salvar()}
              disabled={isCreating || isUpdating || enviandoArquivo}
              data-testid="sst-programa-salvar"
            >
              {(isCreating || isUpdating || enviandoArquivo) && (
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              )}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!excluindoId} onOpenChange={(v) => !v && setExcluindoId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir programa</DialogTitle>
            <DialogDescription>
              O laudo sai da aba e deixa de contar para o painel de validade. Não há como desfazer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExcluindoId(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => void confirmarExclusao()}
              disabled={isDeleting}
              data-testid="sst-programa-excluir-confirmar"
            >
              {isDeleting ? 'Excluindo...' : 'Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
