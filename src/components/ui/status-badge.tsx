import { cn } from '@/lib/utils';
import { Badge } from './badge';
import { motion } from 'framer-motion';

type StatusVariant = 'success' | 'warning' | 'error' | 'info' | 'default';

type StatusType =
  | 'ativo'
  | 'inativo'
  | 'ferias'
  | 'afastado'
  | 'desligado'
  | 'demitido'
  | 'pendente'
  | 'aprovado'
  | 'rejeitado'
  | 'processando';

type TomStatus = { label?: string; dot: string; bg: string; text: string };

const TONS: Record<StatusVariant, { dot: string; bg: string; text: string }> = {
  success: { dot: 'bg-success', bg: 'bg-success/10', text: 'text-success' },
  info: { dot: 'bg-info', bg: 'bg-info/10', text: 'text-info' },
  warning: { dot: 'bg-warning', bg: 'bg-warning/10', text: 'text-warning' },
  error: { dot: 'bg-destructive', bg: 'bg-destructive/10', text: 'text-destructive' },
  default: { dot: 'bg-muted-foreground', bg: 'bg-muted/50', text: 'text-muted-foreground' },
};

/** Situação → cor e rótulo em português. O mapa é UMA fonte para as telas (E142). */
const SITUACOES: Record<string, StatusVariant> = {};

function registrar(tom: StatusVariant, chaves: string[], rotulos: Record<string, string> = {}) {
  for (const chave of chaves) {
    SITUACOES[chave] = tom;
    if (rotulos[chave]) ROTULOS_CURTOS[chave] = rotulos[chave];
  }
}

const ROTULOS_CURTOS: Record<string, string> = {};

registrar(
  'success',
  [
    'ativa',
    'aprovada',
    'vigente',
    'concluido',
    'concluida',
    'pago',
    'quitado',
    'reembolsada',
    'resolvido',
    'realizado',
    'efetivado',
    'assinado',
    'assinada',
    'publicado',
    'conciliado',
    'contabilizado',
    'transmitido',
    'transmitida',
    'entregue',
    'sucesso',
    'processado',
    'processada',
    'processado_com_sucesso',
    'confirmada',
    'validado',
    'validada',
    'gozado',
    'ativo',
    'aprovado',
    'fechada',
    'paga',
  ],
  { processado_com_sucesso: 'Processado' }
);

registrar(
  'info',
  [
    'enviado',
    'enviada',
    'gerado',
    'gerada',
    'calculado',
    'planejado',
    'planejada',
    'em_andamento',
    'em_curso',
    'em_aquisicao',
    'em_processamento',
    'revisando',
    'agendado',
    'confirmado',
    'respondido',
    'programada',
    'em_gozo',
    'aprovado_gestor',
    'aprovado_rh',
    'aprovado_financeiro',
    'integrado_folha',
    'simulado',
    'processando',
    'calculada',
    'ferias',
  ],
  {
    em_aquisicao: 'Em aquisição',
    aprovado_gestor: 'Aprovado pelo gestor',
    aprovado_rh: 'Aprovado pelo RH',
    aprovado_financeiro: 'Aprovado pelo financeiro',
    integrado_folha: 'Na folha',
    simulado: 'Simulado (teste)',
  }
);

registrar(
  'warning',
  [
    'em_analise',
    'aberto',
    'solicitada',
    'suspenso',
    'manutencao',
    'vencendo',
    'aguardando_inicio',
    'pendente',
    'afastado',
    'conferida',
    'rascunho',
  ],
  { em_analise: 'Em análise', aguardando_inicio: 'Aguardando início' }
);

registrar('error', [
  'rejeitada',
  'recusado',
  'recusada',
  'erro',
  'falhou',
  'vencido',
  'vencida',
  'estornado',
  'faltou',
  'rejeitado',
  'desligado',
  'demitido',
]);

registrar('default', [
  'cancelado',
  'cancelada',
  'arquivado',
  'encerrado',
  'encerrada',
  'finalizado',
  'utilizado',
  'pausado',
  'inativa',
  'desativado',
  'expirado',
  'inativo',
]);

/** Situação fora do mapa: sem underline e com a inicial maiúscula. */
function rotuloDesconhecido(status: string) {
  const texto = status.replace(/_/g, ' ').trim();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export interface StatusBadgeProps {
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
