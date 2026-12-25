/**
 * Detalhe do onboarding — a janela que a versão anterior não tinha.
 *
 * O checklist completo de tarefas (com o botão "Concluir" por tarefa) SAiu do
 * card e passou a viver AQUI, aberto por "Ver onboarding". Assim o card da grade
 * fica compacto e esta tela pode ser densa sem poluir a listagem.
 *
 * Mesma receita de janela do sistema (`DetalhesAdmissaoDialog`,
 * `AnimatedCascadeDialog`): Radix + Framer, véu `bg-black/60 backdrop-blur-sm`,
 * casca que abre de dentro para fora (`cascadeShellVariants`) e cascata de
 * entrada/saída (`cascadeItemVariants`). Nada de coreografia nova.
 *
 * FUNCIONALIDADE: cada tarefa pendente tem "Concluir" (a MESMA mutation do
 * módulo) e o rodapé tem "Copiar mensagem de boas-vindas" + "Fechar".
 */
import { useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, CheckCircle2, Circle, Mail, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { iniciais, inicioDoDia } from './admissoesDerivacoes';
import { corAvatar } from './onboardingComum';
import {
  formatarPrazo,
  prazoDaTarefa,
  progressoOnboarding,
  resumoOnboarding,
  type ColaboradorOnboarding,
  type TarefaOnboarding,
} from './onboardingDerivacoes';
import {
  cascadeContainerVariants,
  cascadeItemVariants,
  cascadeOverlayVariants,
  cascadeShellVariants,
} from '@/components/ui/cascade-motion';

/** Blocos da cascata: cabeçalho + corpo + rodapé. */
const BLOCOS_CASCATA = 3;
const SHELL_CASCATA = cascadeShellVariants(BLOCOS_CASCATA);
const OVERLAY_CASCATA = cascadeOverlayVariants(BLOCOS_CASCATA);

export interface OnboardingDetalheDialogProps {
  colaborador: ColaboradorOnboarding | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Marca uma tarefa como concluída (id). */
  onConcluirTarefa: (tarefaId: string) => void;
  /** Id da tarefa cuja gravação está em andamento (spinner + bloqueio). */
  tarefaConcluindo?: string | null;
  /** Copia a mensagem de boas-vindas do colaborador do modal. */
  onCopiarMensagemBoasVindas: (colaborador: ColaboradorOnboarding) => void;
  /**
   * Acrescenta uma tarefa ao checklist desta admissão. Pode devolver a Promise
   * da gravação: o formulário só se limpa e recolhe quando ela resolve, então
   * um erro de banco não faz o RH redigitar.
   */
  onCriarTarefa?: (dados: { titulo: string; descricao?: string; prazoDias?: number }) => void | Promise<unknown>;
  /** `true` enquanto a tarefa nova está sendo gravada. */
  criandoTarefa?: boolean;
  /** Remove a tarefa (id) do checklist. */
  onExcluirTarefa?: (tarefaId: string) => void;
  /** Id da tarefa em exclusão (spinner + bloqueio). */
  tarefaExcluindo?: string | null;
}

/** Linha de tarefa do checklist (com "Concluir" quando ainda pendente). */
function LinhaTarefa({
  tarefa,
  hoje,
  concluindo,
  onConcluir,
  onExcluir,
  excluindo,
}: {
  tarefa: TarefaOnboarding;
  hoje: number;
  concluindo: boolean;
  onConcluir: (tarefaId: string) => void;
  onExcluir?: (tarefaId: string) => void;
  excluindo?: boolean;
}) {
  const feito = tarefa.concluida === true;
  const prazo = formatarPrazo(prazoDaTarefa(tarefa), hoje);

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-xl border border-border bg-background/40 p-3',
        feito && 'opacity-70'
      )}
    >
      <span
        className={cn(
          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2',
          feito ? 'border-success bg-success text-white' : 'border-muted-foreground/30'
        )}
      >
        {feito && <CheckCircle2 className="h-3 w-3" />}
      </span>

      <div className="min-w-0 flex-1">
        <p className={cn('text-[13px] font-medium text-foreground', feito && 'text-muted-foreground line-through')}>
          {tarefa.titulo || 'Tarefa sem título'}
        </p>
        {tarefa.descricao && (
          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{tarefa.descricao}</p>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-muted-foreground">
          {prazo && (
            <span
              className={cn(
                'inline-flex items-center gap-1',
                !feito && prazo.tom === 'atraso' && 'text-[hsl(var(--destructive-vivid))]'
              )}
            >
              <CalendarClock className="h-3 w-3" /> {prazo.texto}
            </span>
          )}
          {tarefa.responsavel_nome && <span className="truncate">{tarefa.responsavel_nome}</span>}
        </div>
      </div>

      {!feito && (
        <Button
          size="sm"
          variant="ghost"
<<<<<<< HEAD
          className="shrink-0 gap-1 text-[11px] text-success hover:bg-success/10 hover:text-success"
=======
          className=" shrink-0 gap-1 text-[11px] text-success hover:bg-success/10 hover:text-success"
>>>>>>> origin/copilot/fix-design-e075-botoes-261226-2000
          disabled={concluindo}
          onClick={() => {
            if (tarefa.id != null) onConcluir(String(tarefa.id));
          }}
        >
          {concluindo ? <Spinner size="sm" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Concluir
        </Button>
      )}

      {onExcluir && tarefa.id != null && (
        <ConfirmDialog
          titulo={`Excluir "${tarefa.titulo || 'tarefa sem título'}"?`}
          descricao="A tarefa sai do checklist desta admissão. Não há como desfazer."
          pendente={!!excluindo}
          onConfirm={() => onExcluir(String(tarefa.id))}
          trigger={
            <Button
              size="sm"
              variant="ghost"
<<<<<<< HEAD
              className="w-7 shrink-0 p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
=======
              className=" w-7 shrink-0 p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
>>>>>>> origin/copilot/fix-design-e075-botoes-261226-2000
              aria-label={`Excluir tarefa ${tarefa.titulo || ''}`.trim()}
              disabled={!!excluindo}
            >
              {excluindo ? <Spinner size="sm" /> : <Trash2 className="h-3.5 w-3.5" />}
            </Button>
          }
        />
      )}
    </div>
  );
}

/** Formulário de tarefa nova (título obrigatório; descrição e prazo opcionais). */
function NovaTarefa({
  onCriar,
  pendente,
}: {
  onCriar: (dados: { titulo: string; descricao?: string; prazoDias?: number }) => void | Promise<unknown>;
  pendente: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [prazo, setPrazo] = useState('');

  const limpar = () => {
    setTitulo('');
    setDescricao('');
    setPrazo('');
    setAberto(false);
  };

  if (!aberto) {
    return (
      <Button
        size="sm"
        variant="outline"
        className="mt-1 h-8 w-full gap-1.5 border-dashed text-[11.5px] font-semibold"
        onClick={() => setAberto(true)}
        data-testid="abrir-nova-tarefa"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden /> Nova tarefa
      </Button>
    );
  }

  const prazoDias = Number.parseInt(prazo, 10);

  return (
    <form
      data-testid="nova-tarefa-jornada"
      className="mt-1 space-y-2.5 rounded-xl border border-border bg-background/40 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!titulo.trim() || pendente) return;
        const resultado = onCriar({
          titulo: titulo.trim(),
          ...(descricao.trim() ? { descricao: descricao.trim() } : {}),
          ...(Number.isFinite(prazoDias) && prazoDias > 0 ? { prazoDias } : {}),
        });
        // Gravou: limpa e recolhe. Falhou: o texto fica onde está (o aviso de
        // erro é do chamador) para o RH tentar de novo sem redigitar.
        if (resultado && typeof (resultado as Promise<unknown>).then === 'function') {
          (resultado as Promise<unknown>).then(limpar, () => undefined);
          return;
        }
        limpar();
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="tarefa-titulo" className="text-[11px]">
          Título
        </Label>
        <Input
          id="tarefa-titulo"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="Exame médico admissional"
          className="h-8 text-[12.5px]"
        />
      </div>
      <div className="grid gap-2.5 sm:grid-cols-[1fr_7rem]">
        <div className="space-y-1">
          <Label htmlFor="tarefa-descricao" className="text-[11px]">
            Descrição (opcional)
          </Label>
          <Input
            id="tarefa-descricao"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="ASO na clínica conveniada"
            className="h-8 text-[12.5px]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="tarefa-prazo" className="text-[11px]">
            Prazo (dias)
          </Label>
          <Input
            id="tarefa-prazo"
            type="number"
            min={1}
            value={prazo}
            onChange={(e) => setPrazo(e.target.value)}
            placeholder="5"
            className="h-8 text-[12.5px]"
          />
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-8 text-[11.5px]"
          disabled={pendente}
          onClick={limpar}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          size="sm"
          className="h-8 text-[11.5px] font-semibold"
          disabled={!titulo.trim() || pendente}
        >
          {pendente ? 'Adicionando…' : 'Adicionar tarefa'}
        </Button>
      </div>
    </form>
  );
}

export function OnboardingDetalheDialog({
  colaborador,
  open,
  onOpenChange,
  onConcluirTarefa,
  tarefaConcluindo,
  onCopiarMensagemBoasVindas,
  onCriarTarefa,
  criandoTarefa = false,
  onExcluirTarefa,
  tarefaExcluindo,
}: OnboardingDetalheDialogProps) {
  const tarefas = colaborador?.tarefas ?? [];
  const progresso = progressoOnboarding(tarefas);
  const hoje = inicioDoDia(new Date());
  const resumo = resumoOnboarding(tarefas, hoje);
  const corBarra =
    progresso.valor >= 100 ? 'bg-success' : resumo.atrasadas > 0 ? 'bg-[hsl(var(--destructive-vivid))]' : 'bg-primary';

  return (
    <DialogPrimitive.Root open={open && !!colaborador} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && colaborador && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
                variants={OVERLAY_CASCATA}
                initial="closed"
                animate="open"
                exit="closed"
              />
            </DialogPrimitive.Overlay>

            <DialogPrimitive.Content asChild forceMount>
              <motion.div
                className="fixed left-[50%] top-[50%] z-50 flex max-h-[85vh] w-[calc(100vw-2rem)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl"
                style={{ transformOrigin: 'top center' }}
                variants={SHELL_CASCATA}
                initial="closed"
                animate="open"
                exit="closed"
              >
                <motion.div
                  className="flex min-h-0 flex-1 flex-col"
                  variants={cascadeContainerVariants}
                  initial="closed"
                  animate="open"
                  exit="closed"
                >
                  {/* HEADER — avatar + identificação + progresso + contadores */}
                  <motion.div
                    variants={cascadeItemVariants}
                    className="shrink-0 border-b border-border bg-muted/20 px-5 py-4"
                  >
                    <DialogPrimitive.Title className="sr-only">Onboarding de {colaborador.nome}</DialogPrimitive.Title>
                    <DialogPrimitive.Description className="sr-only">
                      Acompanhamento das tarefas de integração do colaborador
                    </DialogPrimitive.Description>

                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden
                        className={cn(
                          'flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-sm font-semibold',
                          corAvatar(colaborador.nome)
                        )}
                      >
                        {iniciais(colaborador.nome)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-base font-semibold text-foreground">
                          {colaborador.nome || 'Candidato sem nome'}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {[colaborador.cargo, colaborador.departamento].filter(Boolean).join(' • ')}
                        </p>
                      </div>
                      <p className="shrink-0 pr-9 font-display text-lg font-semibold tabular-nums text-foreground">
                        {progresso.valor}%
                      </p>
                    </div>

                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
                      <div
                        className={cn('h-full rounded-full barra-progresso-preenchimento', corBarra)}
                        style={{ width: `${progresso.valor}%` }}
                      />
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                      <span className="inline-flex items-center gap-1 text-success">
                        <CheckCircle2 className="h-3 w-3" /> {resumo.concluidas} concluída(s)
                      </span>
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Circle className="h-3 w-3" /> {resumo.pendentes} pendente(s)
                      </span>
                      {resumo.atrasadas > 0 && (
                        <span className="inline-flex items-center gap-1 text-[hsl(var(--destructive-vivid))]">
                          <CalendarClock className="h-3 w-3" /> {resumo.atrasadas} em risco
                        </span>
                      )}
                    </div>
                  </motion.div>

                  {/* CORPO — o checklist completo (a única viewport de rolagem) */}
                  <motion.div
                    variants={cascadeItemVariants}
                    className="min-h-0 flex-1 space-y-2 overflow-y-auto px-5 py-4"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                      Tarefas de integração
                    </p>
                    {tarefas.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted-foreground">
                        Esta admissão não tem tarefas de onboarding.
                      </p>
                    ) : (
                      tarefas.map((tarefa) => (
                        <LinhaTarefa
                          key={String(tarefa.id)}
                          tarefa={tarefa}
                          hoje={hoje}
                          concluindo={tarefaConcluindo != null && String(tarefa.id) === String(tarefaConcluindo)}
                          onConcluir={onConcluirTarefa}
                          onExcluir={onExcluirTarefa}
                          excluindo={tarefaExcluindo != null && String(tarefa.id) === String(tarefaExcluindo)}
                        />
                      ))
                    )}
                    {onCriarTarefa && <NovaTarefa onCriar={onCriarTarefa} pendente={criandoTarefa} />}
                  </motion.div>

                  {/* RODAPÉ — e-mail + fechar */}
                  <motion.div
                    variants={cascadeItemVariants}
                    className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-muted/20 px-5 py-3"
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 text-xs"
                      onClick={() => onCopiarMensagemBoasVindas(colaborador)}
                    >
                      <Mail className="h-4 w-4" /> Copiar mensagem de boas-vindas
                    </Button>
                    <DialogPrimitive.Close asChild>
                      <Button variant="ghost" size="sm" className="text-xs">
                        Fechar
                      </Button>
                    </DialogPrimitive.Close>
                  </motion.div>
                </motion.div>

                <DialogPrimitive.Close className="absolute right-3 top-3 z-10 flex w-7 items-center justify-center rounded-md opacity-70 transition-colors hover:bg-accent hover:opacity-100">
                  <X className="h-4 w-4" />
                  <span className="sr-only">Fechar</span>
                </DialogPrimitive.Close>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
