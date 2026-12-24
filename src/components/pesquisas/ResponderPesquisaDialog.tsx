import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Spinner } from '@/components/ui/spinner';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts';
import { pesquisaService } from '@/services';
import { safeErrorMessage } from '@/utils/safeError';
import { cn } from '@/lib/utils';
import type { PesquisaListada } from './pesquisasComum';

interface ResponderPesquisaDialogProps {
  pesquisa: PesquisaListada | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Recarrega a lista/painel depois de gravar. */
  onRespondida: () => void;
}

const ESCALA = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/**
 * Responder uma pesquisa publicada — a metade que faltava do módulo de clima.
 *
 * `pesquisas_respostas` existia com RLS por empresa (policies
 * `pesquisas_respostas_*`, migration 20260315222047) e NENHUM chamador no
 * front: dava para criar, publicar e encerrar pesquisa, nunca responder.
 *
 * Em pesquisa identificada a resposta carrega o `colaborador_id` do próprio
 * usuário (e-mail do login contra `v_colaboradores_pii_projetada`, o mesmo
 * caminho do Ponto) e quem já respondeu não responde de novo. Em pesquisa
 * anônima não há como saber quem respondeu, então a tela diz isso em vez de
 * fingir controle de duplicidade.
 */
export function ResponderPesquisaDialog({ pesquisa, open, onOpenChange, onRespondida }: ResponderPesquisaDialogProps) {
  const { user } = useAuth();
  const pesquisaId = pesquisa?.id;
  const identificada = pesquisa?.anonima === false;
  const [respostas, setRespostas] = useState<Record<string, string>>({});

  const { data: perguntas = [], isLoading } = useQuery({
    queryKey: ['pesquisa-perguntas-responder', pesquisaId],
    enabled: !!pesquisaId && open,
    queryFn: () => pesquisaService.listarPerguntas(pesquisaId!),
  });

  const { data: meuColaborador } = useQuery({
    queryKey: ['me-colaborador-pesquisa', user?.email],
    enabled: !!user?.email && open && identificada,
    queryFn: async () => {
      const { data } = await supabase
        .from('v_colaboradores_pii_projetada')
        .select('id, nome_completo')
        .eq('email', user!.email!)
        .maybeSingle();
      return data as { id: string; nome_completo: string | null } | null;
    },
  });

  const { data: jaRespondeu = false } = useQuery({
    queryKey: ['pesquisa-ja-respondeu', pesquisaId, meuColaborador?.id],
    enabled: !!pesquisaId && open && identificada && !!meuColaborador?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pesquisas_respostas')
        .select('id')
        .eq('pesquisa_id', pesquisaId!)
        .eq('colaborador_id', meuColaborador!.id)
        .limit(1);
      if (error) throw error;
      return !!data?.length;
    },
  });

  const obrigatoriasPendentes = useMemo(
    () => perguntas.filter((p) => p.obrigatoria !== false && !(respostas[p.id] ?? '').trim()),
    [perguntas, respostas]
  );

  const semColaborador = identificada && !meuColaborador?.id;

  const enviar = useMutation({
    mutationFn: async () => {
      if (!pesquisaId) throw new Error('Nenhuma pesquisa selecionada.');
      if (semColaborador) {
        throw new Error('Esta pesquisa é identificada e o seu login não está ligado a um colaborador.');
      }
      const linhas = perguntas
        .map((p) => ({ pergunta: p, valor: (respostas[p.id] ?? '').trim() }))
        .filter(({ valor }) => valor !== '')
        .map(({ pergunta, valor }) => ({
          pesquisa_id: pesquisaId,
          pergunta_id: pergunta.id,
          colaborador_id: identificada ? meuColaborador!.id : null,
          // `escala` grava 0–10 e `sim_nao` grava 1/0, ambos em
          // `valor_numerico`, para a média e o "% Sim" saírem de uma coluna
          // numérica em vez de comparar texto.
          valor_numerico: pergunta.tipo === 'texto_livre' ? null : Number(valor),
          valor_texto: pergunta.tipo === 'texto_livre' ? valor : null,
        }));
      if (!linhas.length) throw new Error('Responda pelo menos uma pergunta.');
      await pesquisaService.enviarRespostas(linhas);
    },
    onSuccess: () => {
      toast.success('Resposta registrada. Obrigado!');
      setRespostas({});
      onRespondida();
      onOpenChange(false);
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao registrar a resposta.')),
  });

  const podeEnviar =
    !!perguntas.length && !obrigatoriasPendentes.length && !semColaborador && !jaRespondeu && !enviar.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Responder pesquisa</DialogTitle>
          <DialogDescription className="font-body">
            {pesquisa?.titulo}
            {pesquisa?.anonima === false ? ' · identificada' : ' · anônima'}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner size="lg" />
          </div>
        ) : !perguntas.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground font-body">
            Esta pesquisa ainda não tem perguntas cadastradas.
          </p>
        ) : jaRespondeu ? (
          <p className="py-6 text-center text-sm text-muted-foreground font-body" data-testid="pesquisa-ja-respondeu">
            Você já respondeu esta pesquisa.
          </p>
        ) : (
          <div className="space-y-5">
            {semColaborador && (
              <p className="rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-foreground font-body">
                Pesquisa identificada: o seu login não está ligado a nenhum colaborador desta empresa, então a resposta
                não pode ser gravada.
              </p>
            )}
            {perguntas.map((p, i) => {
              const valor = respostas[p.id] ?? '';
              const marcar = (v: string) => setRespostas((atual) => ({ ...atual, [p.id]: v }));
              return (
                <div key={p.id} className="space-y-2">
                  <Label htmlFor={`pergunta-${p.id}`} className="font-body text-sm leading-snug">
                    {i + 1}. {p.texto}
                    {p.obrigatoria !== false && <span className="text-destructive"> *</span>}
                  </Label>

                  {p.tipo === 'texto_livre' ? (
                    <Textarea
                      id={`pergunta-${p.id}`}
                      value={valor}
                      onChange={(e) => marcar(e.target.value)}
                      rows={3}
                      className="rounded-xl font-body"
                    />
                  ) : p.tipo === 'sim_nao' ? (
                    <div className="flex gap-2" id={`pergunta-${p.id}`}>
                      {[
                        { v: '1', rotulo: 'Sim' },
                        { v: '0', rotulo: 'Não' },
                      ].map((op) => (
                        <Button>
                          key={op.v}
                          type="button"
                          variant={valor === op.v ? 'default' : 'outline'}
                          size="sm"
                          className="rounded-xl font-body"
                          aria-pressed={valor === op.v}
                          onClick={() => marcar(op.v)}
                        >
                          {op.rotulo}
                        </Button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1" id={`pergunta-${p.id}`}>
                      {ESCALA.map((n) => (
                        <Button>
                          key={n}
                          type="button"
                          variant={valor === String(n) ? 'default' : 'outline'}
                          size="icon"
                          className={cn('h-8 w-8 rounded-lg font-body text-xs')}
                          aria-label={`Nota ${n}`}
                          aria-pressed={valor === String(n)}
                          onClick={() => marcar(String(n))}
                        >
                          {n}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" className="rounded-xl font-body" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          <Button>
            className="rounded-xl font-body gap-1.5"
            data-testid="pesquisa-enviar-resposta"
            disabled={!podeEnviar}
            onClick={() => enviar.mutate()}
          >
            {enviar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Enviar resposta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
