import { useAuth } from '@/contexts/AuthContext';
import { usePreferenciasNotificacao } from '@/hooks/usePreferenciasNotificacao';
import { Switch } from '@/components/ui/switch';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';

/**
 * Interruptores de alerta do próprio usuário logado. Usado na aba Notificações
 * das Configurações e na aba de mesmo assunto do Portal — mesma linha de
 * `portal_notificacoes_settings`, então um caminho só evita as duas telas
 * divergirem. Cada interruptor grava na hora: não existe botão "salvar", o que
 * torna explícito que a preferência já está valendo.
 *
 * Só existem os canais que o sistema de fato entrega: e-mail e push.
 */
export function PreferenciasNotificacao() {
  const { user } = useAuth();
  const { preferencias, carregando, erro, recarregar, salvar, salvando } = usePreferenciasNotificacao(user?.id);

  if (carregando) {
    return (
      <div className="flex items-center gap-2 p-5 text-sm text-muted-foreground" role="status">
        <Spinner /> Carregando suas preferências…
      </div>
    );
  }

  if (erro) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm">
        <span className="text-destructive">Não foi possível carregar suas preferências de notificação.</span>
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={recarregar}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  const linhas: {
    campo: 'email_alertas' | 'push_alertas' | 'alertar_ferias' | 'alertar_holerite';
    titulo: string;
    descricao: string;
  }[] = [
    {
      campo: 'email_alertas',
      titulo: 'Alertas por e-mail',
      descricao: 'Receba os avisos do sistema na sua caixa de entrada.',
    },
    {
      campo: 'push_alertas',
      titulo: 'Notificações push',
      descricao: 'Receba os avisos no navegador ou no celular.',
    },
    {
      campo: 'alertar_ferias',
      titulo: 'Vencimento de férias',
      descricao: 'Avisar quando o período de férias estiver para vencer.',
    },
    {
      campo: 'alertar_holerite',
      titulo: 'Novos holerites',
      descricao: 'Avisar quando um holerite novo for publicado.',
    },
  ];

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground">
        As mudanças valem na hora, para a sua conta.
        {salvando ? ' Salvando…' : ''}
      </p>
      <div className="space-y-4">
        {linhas.slice(0, 2).map((l) => (
          <div key={l.campo} className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">{l.titulo}</p>
              <p className="text-xs text-muted-foreground">{l.descricao}</p>
            </div>
            <Switch
              id={`notif-${l.campo}`}
              aria-label={l.titulo}
              checked={!!preferencias[l.campo]}
              disabled={salvando}
              onCheckedChange={(v) => salvar({ [l.campo]: v })}
            />
          </div>
        ))}
      </div>
      <Separator className="bg-border/20" />
      <div className="space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sobre o que me avisar</p>
        {linhas.slice(2).map((l) => (
          <div key={l.campo} className="flex items-center justify-between gap-4">
            <Label htmlFor={`notif-${l.campo}`} className="flex flex-col items-start gap-0.5 font-normal">
              <span className="text-sm">{l.titulo}</span>
              <span className="text-xs text-muted-foreground">{l.descricao}</span>
            </Label>
            <Switch
              id={`notif-${l.campo}`}
              aria-label={l.titulo}
              checked={!!preferencias[l.campo]}
              disabled={salvando}
              onCheckedChange={(v) => salvar({ [l.campo]: v })}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
