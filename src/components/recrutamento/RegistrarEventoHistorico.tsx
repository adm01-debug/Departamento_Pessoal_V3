import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CalendarClock, ClipboardList, MessageSquarePlus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { recrutamentoService } from '@/services/recrutamentoService';
import { datetimeLocalToISO } from '@/utils/dateLocal';
import { safeErrorMessage } from '@/utils/safeError';

/**
 * REGISTRAR NO HISTÓRICO DO CANDIDATO — a escrita que faltava na tela.
 *
 * `CandidatoTimeline` já lê `recrutamento_entrevistas`, `recrutamento_testes` e
 * `recrutamento_anotacoes`, e o serviço já tinha `agendarEntrevista`,
 * `registrarTeste` e `adicionarAnotacao` — mas nenhuma tela chamava esses três
 * métodos, então o histórico de qualquer candidatura nascia e ficava vazio.
 * Resultado prático: entrevista marcada por WhatsApp, teste enviado por e-mail e
 * parecer do entrevistador ficavam fora do sistema, e quem assumia o processo
 * depois não via nada.
 *
 * Os domínios de `tipo`/`status` seguem os CHECKs da tabela
 * (`recrutamento_entrevistas_tipo_check`, `..._status_check`): nada é inventado
 * aqui. `empresa_id` NÃO é enviado — o trigger `fill_recrutamento_child_empresa`
 * preenche a partir da candidatura.
 */

type TipoEvento = 'entrevista' | 'teste' | 'anotacao';

/** `recrutamento_entrevistas_tipo_check`. */
const MODOS_ENTREVISTA = [
  { id: 'presencial', label: 'Presencial' },
  { id: 'remoto', label: 'Remoto' },
  { id: 'telefone', label: 'Telefone' },
] as const;

type ModoEntrevista = (typeof MODOS_ENTREVISTA)[number]['id'];

const ABAS: { id: TipoEvento; label: string; icone: typeof CalendarClock }[] = [
  { id: 'entrevista', label: 'Entrevista', icone: CalendarClock },
  { id: 'teste', label: 'Teste', icone: ClipboardList },
  { id: 'anotacao', label: 'Anotação', icone: MessageSquarePlus },
];

interface RegistrarEventoHistoricoProps {
  candidaturaId: string;
}

export function RegistrarEventoHistorico({ candidaturaId }: RegistrarEventoHistoricoProps) {
  const { user } = useAuth();
  const qc = useQueryClient();

  const [aberto, setAberto] = useState(false);
  const [tipo, setTipo] = useState<TipoEvento>('entrevista');

  // Entrevista
  const [data, setData] = useState('');
  const [hora, setHora] = useState('');
  const [modo, setModo] = useState<ModoEntrevista>('presencial');
  const [local, setLocal] = useState('');
  // Teste
  const [nomeTeste, setNomeTeste] = useState('');
  const [urlTeste, setUrlTeste] = useState('');
  // Anotação
  const [anotacao, setAnotacao] = useState('');
  const [privada, setPrivada] = useState(false);

  function limpar() {
    setData('');
    setHora('');
    setLocal('');
    setNomeTeste('');
    setUrlTeste('');
    setAnotacao('');
    setPrivada(false);
  }

  const registrar = useMutation({
    mutationFn: async () => {
      if (tipo === 'entrevista') {
        const dataHora = datetimeLocalToISO(`${data}T${hora}`);
        if (!dataHora) throw new Error('Informe a data e a hora da entrevista.');
        return recrutamentoService.agendarEntrevista({
          candidatura_id: candidaturaId,
          data_hora: dataHora,
          tipo: modo,
          status: 'agendada',
          entrevistador_id: user?.id ?? null,
          ...(local.trim() ? { local_link: local.trim() } : {}),
        });
      }
      if (tipo === 'teste') {
        return recrutamentoService.registrarTeste({
          candidatura_id: candidaturaId,
          nome_teste: nomeTeste.trim(),
          status: 'enviado',
          ...(urlTeste.trim() ? { url_teste: urlTeste.trim() } : {}),
        });
      }
      return recrutamentoService.adicionarAnotacao({
        candidatura_id: candidaturaId,
        anotacao: anotacao.trim(),
        privada,
        usuario_id: user?.id ?? null,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['candidato-timeline', candidaturaId] });
      toast.success(
        tipo === 'entrevista'
          ? 'Entrevista agendada no histórico.'
          : tipo === 'teste'
            ? 'Teste registrado no histórico.'
            : 'Anotação adicionada ao histórico.'
      );
      limpar();
      setAberto(false);
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Falha ao registrar o evento no histórico.')),
  });

  const incompleto =
    tipo === 'entrevista'
      ? !data || !hora
      : tipo === 'teste'
        ? nomeTeste.trim().length === 0
        : anotacao.trim().length === 0;

  if (!aberto) {
    return (
      <div className="mb-3 flex justify-end">
        <Button
          size="sm"
          variant="outline"
          className="h-8 gap-1.5 rounded-lg px-3 text-[12px] font-semibold"
          onClick={() => setAberto(true)}
          data-testid="abrir-registro-historico"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Registrar no histórico
        </Button>
      </div>
    );
  }

  return (
    <form
      data-testid="registro-historico"
      className="mb-4 space-y-3 rounded-xl border border-border/40 bg-background/40 p-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!incompleto && !registrar.isPending) registrar.mutate();
      }}
    >
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo de registro">
        {ABAS.map((aba) => {
          const Icone = aba.icone;
          const ativa = aba.id === tipo;
          return (
            <Button
              key={aba.id}
              type="button"
              size="sm"
              variant={ativa ? 'default' : 'outline'}
              aria-pressed={ativa}
              className={cn('h-7 gap-1.5 rounded-lg px-2.5 text-[11.5px] font-semibold')}
              onClick={() => setTipo(aba.id)}
            >
              <Icone className="h-3.5 w-3.5" aria-hidden />
              {aba.label}
            </Button>
          );
        })}
      </div>

      {tipo === 'entrevista' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="evento-data">Data</Label>
            <Input id="evento-data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="evento-hora">Hora</Label>
            <Input id="evento-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <span className="text-sm font-medium leading-none">Formato</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Formato da entrevista">
              {MODOS_ENTREVISTA.map((m) => (
                <Button
                  key={m.id}
                  type="button"
                  size="sm"
                  variant={modo === m.id ? 'secondary' : 'outline'}
                  aria-pressed={modo === m.id}
                  className="h-7 rounded-lg px-2.5 text-[11.5px]"
                  onClick={() => setModo(m.id)}
                >
                  {m.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="evento-local">Local ou link (opcional)</Label>
            <Input
              id="evento-local"
              value={local}
              onChange={(e) => setLocal(e.target.value)}
              placeholder="Sala 2 ou https://meet…"
            />
          </div>
        </div>
      )}

      {tipo === 'teste' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="evento-nome-teste">Nome do teste</Label>
            <Input
              id="evento-nome-teste"
              value={nomeTeste}
              onChange={(e) => setNomeTeste(e.target.value)}
              placeholder="Teste técnico"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="evento-url-teste">Link do teste (opcional)</Label>
            <Input
              id="evento-url-teste"
              value={urlTeste}
              onChange={(e) => setUrlTeste(e.target.value)}
              placeholder="https://…"
            />
          </div>
        </div>
      )}

      {tipo === 'anotacao' && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="evento-anotacao">Anotação</Label>
            <Textarea
              id="evento-anotacao"
              rows={3}
              value={anotacao}
              onChange={(e) => setAnotacao(e.target.value)}
              placeholder="O que ficou combinado no processo"
            />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="evento-privada" checked={privada} onCheckedChange={(valor) => setPrivada(valor === true)} />
            <Label htmlFor="evento-privada" className="text-[12px] font-normal">
              Anotação privada (visível só para admin e RH)
            </Label>
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-8 rounded-lg px-3"
          disabled={registrar.isPending}
          onClick={() => {
            limpar();
            setAberto(false);
          }}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          size="sm"
          className="h-8 rounded-lg px-3 font-semibold"
          disabled={incompleto || registrar.isPending}
        >
          {registrar.isPending ? 'Registrando…' : 'Registrar'}
        </Button>
      </div>
    </form>
  );
}
