import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Clock, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/useAuth';
import { CHAVE_JORNADA_PADRAO, useJornadaPadrao } from '@/hooks/useJornadaPadrao';
import { parametrosFolhaService } from '@/services/folha/parametrosFolhaService';
import { formatDate } from '@/utils/format';
import { safeErrorMessage } from '@/utils/safeError';

const VAZIO = { data: '', horas: '', motivo: '' };

/**
 * Horas por semana que o modelo de contrato e uma jornada nova trazem, por data. O
 * horário de cada pessoa no ponto não sai daqui. Quem decide se pode mudar é o banco
 * (`definir_jornada_padrao`).
 */
export function JornadaPadraoCard() {
  const ids = { data: useId(), horas: useId(), motivo: useId() };
  const qc = useQueryClient();
  const { user, isAdmin } = useAuth();
  const podeMudar = isAdmin || (user?.roles ?? []).includes('rh');
  const { regras, isError } = useJornadaPadrao();
  const [aberto, setAberto] = useState(false);
  const [form, setForm] = useState(VAZIO);
  const campo = (nome: keyof typeof VAZIO) => ({
    id: ids[nome],
    value: form[nome],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [nome]: e.target.value })),
  });

  const horas = Number(form.horas.replace(',', '.'));
  const valido =
    /^\d{4}-\d{2}-\d{2}$/.test(form.data) &&
    horas >= 20 &&
    horas <= 44 &&
    form.motivo.trim().length >= 10;

  const salvar = useMutation({
    mutationFn: () => parametrosFolhaService.definirJornada(form.data, horas, form.motivo.trim()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CHAVE_JORNADA_PADRAO });
      setAberto(false);
      setForm(VAZIO);
      toast.success('Jornada padrão atualizada.');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Falha ao salvar a jornada padrão.')),
  });

  if (isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Não foi possível carregar a jornada padrão.
      </p>
    );
  }
  if (!regras) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Clock className="h-4 w-4 text-primary" /> Jornada padrão
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <ul className="space-y-1">
          {regras.map((r) => (
            <li key={r.de}>
              {r.horas} horas por semana, desde {formatDate(r.de)}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          Usada no modelo de contrato e ao criar uma jornada. O horário de cada pessoa no ponto não muda por aqui.
        </p>
        {podeMudar && !aberto && (
          <Button variant="outline" size="sm" onClick={() => setAberto(true)}>
            Mudar
          </Button>
        )}
        {podeMudar && aberto && (
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (valido) salvar.mutate();
            }}
          >
            <div className="space-y-1">
              <Label htmlFor={ids.data}>A partir de</Label>
              <Input type="date" {...campo('data')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={ids.horas}>Horas por semana</Label>
              <Input type="number" min={20} max={44} {...campo('horas')} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor={ids.motivo}>Motivo</Label>
              <Textarea rows={2} maxLength={500} {...campo('motivo')} />
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" size="sm" disabled={!valido || salvar.isPending} className="gap-2">
                {salvar.isPending ? <Spinner size="sm" /> : <Save className="h-4 w-4" />}
                Salvar
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setAberto(false)}>
                Cancelar
              </Button>
            </div>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              Contrato emitido de novo para quem já trabalha aqui sai com a jornada da data de admissão. Fica registrado
              quem mudou e por quê.
            </p>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
