import { cn } from '@/lib/utils';
import { Badge } from './badge';
import { motion } from 'framer-motion';

type StatusVariant = 'success' | 'warning' | 'error' | 'info' | 'default';

const TONS: Record<StatusVariant, { dot: string; bg: string; text: string }> = {
  success: { dot: 'bg-success', bg: 'bg-success/10', text: 'text-success' },
  info: { dot: 'bg-info', bg: 'bg-info/10', text: 'text-info' },
  warning: { dot: 'bg-warning', bg: 'bg-warning/10', text: 'text-warning' },
  error: { dot: 'bg-destructive', bg: 'bg-destructive/10', text: 'text-destructive' },
  default: { dot: 'bg-muted-foreground', bg: 'bg-muted/50', text: 'text-muted-foreground' },
};

/** Situação → tom e rótulo em português. O mapa é UMA fonte para as telas (E142). */
const SITUACOES: Record<string, StatusVariant> = {
  // verde
  ativo: 'success',
  ativa: 'success',
  aprovado: 'success',
  aprovada: 'success',
  vigente: 'success',
  concluido: 'success',
  concluida: 'success',
  pago: 'success',
  paga: 'success',
  quitado: 'success',
  reembolsada: 'success',
  resolvido: 'success',
  realizado: 'success',
  efetivado: 'success',
  assinado: 'success',
  assinada: 'success',
  publicado: 'success',
  conciliado: 'success',
  contabilizado: 'success',
  transmitido: 'success',
  transmitida: 'success',
  entregue: 'success',
  sucesso: 'success',
  processado: 'success',
  processada: 'success',
  processado_com_sucesso: 'success',
  confirmada: 'success',
  validado: 'success',
  validada: 'success',
  gozado: 'success',
  fechada: 'success',
  // azul
  enviado: 'info',
  enviada: 'info',
  gerado: 'info',
  gerada: 'info',
  calculado: 'info',
  calculada: 'info',
  planejado: 'info',
  planejada: 'info',
  em_andamento: 'info',
  em_curso: 'info',
  em_aquisicao: 'info',
  em_processamento: 'info',
  revisando: 'info',
  agendado: 'info',
  confirmado: 'info',
  respondido: 'info',
  programada: 'info',
  em_gozo: 'info',
  aprovado_gestor: 'info',
  aprovado_rh: 'info',
  aprovado_financeiro: 'info',
  integrado_folha: 'info',
  simulado: 'info',
  processando: 'info',
  ferias: 'info',
  // amarelo
  em_analise: 'warning',
  aberto: 'warning',
  solicitada: 'warning',
  suspenso: 'warning',
  manutencao: 'warning',
  vencendo: 'warning',
  aguardando_inicio: 'warning',
  pendente: 'warning',
  afastado: 'warning',
  conferida: 'warning',
  rascunho: 'warning',
  // vermelho
  rejeitada: 'error',
  rejeitado: 'error',
  recusado: 'error',
  recusada: 'error',
  erro: 'error',
  falhou: 'error',
  vencido: 'error',
  vencida: 'error',
  estornado: 'error',
  faltou: 'error',
  desligado: 'error',
  demitido: 'error',
  // neutro
  cancelado: 'default',
  cancelada: 'default',
  arquivado: 'default',
  encerrado: 'default',
  encerrada: 'default',
  finalizado: 'default',
  utilizado: 'default',
  pausado: 'default',
  inativo: 'default',
  inativa: 'default',
  desativado: 'default',
  expirado: 'default',
};

const ROTULOS_CURTOS: Record<string, string> = {
  ferias: 'Férias',
  em_aquisicao: 'Em aquisição',
  em_analise: 'Em análise',
  aguardando_inicio: 'Aguardando início',
  processado_com_sucesso: 'Processado',
  aprovado_gestor: 'Aprovado pelo gestor',
  aprovado_rh: 'Aprovado pelo RH',
  aprovado_financeiro: 'Aprovado pelo financeiro',
  integrado_folha: 'Na folha',
  simulado: 'Simulado (teste)',
};

/** Situação fora do mapa: sem underline e com a inicial maiúscula. */
function rotuloDesconhecido(status: string) {
  const texto = status.replace(/_/g, ' ').trim();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

interface StatusBadgeProps {
  status: string;
  /** Cor forçada pela tela quando a situação não tem tom próprio (E142). */
  variant?: StatusVariant;
  /** Tom explícito: vence o mapa de situações. */
  tom?: StatusVariant;
  /** Rótulo explícito: vence o do mapa. */
  label?: string;
  size?: 'sm' | 'md';
  pulse?: boolean;
  className?: string;
}

export function StatusBadge({ status, variant, tom, label, size = 'md', pulse = false, className }: StatusBadgeProps) {
  const key = status
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const tomDoMapa = SITUACOES[key];
  const tomFinal: StatusVariant | undefined = tom ?? tomDoMapa ?? (variant === 'error' ? 'error' : variant);
  const rotulo = label ?? ROTULOS_CURTOS[key] ?? rotuloDesconhecido(status);

  // Situação conhecida ou tom escolhido pela tela: selo com bolinha.
  if (tomFinal) {
    const tons = TONS[tomFinal];
    return (
      <motion.span
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full font-body font-medium',
          tons.bg,
          tons.text,
          size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs',
          className
        )}
      >
        <span
          className={cn(
            'rounded-full shrink-0',
            tons.dot,
            pulse && 'animate-pulse',
            size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2'
          )}
        />
        {rotulo}
      </motion.span>
    );
  }

  // Sem tom nem variant: selo neutro, nunca verde nem 'pendente'.
  return (
    <Badge variant="outline" className={cn('rounded-full font-body', TONS.default.bg, TONS.default.text, className)}>
      {rotulo}
    </Badge>
  );
}

// Helpers para status comuns
export function ColaboradorStatus({ status }: { status: string }) {
  return <StatusBadge status={status} pulse={status === 'ativo'} />;
}

export function FolhaStatus({ status }: { status: string }) {
  return <StatusBadge status={status} />;
}
