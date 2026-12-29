import type { LucideIcon } from 'lucide-react';
import {
  Database,
  Repeat,
  ServerCog,
  UserCog,
  Wrench,
  LayoutDashboard,
  Users,
  UserPlus,
  Clock,
  Umbrella,
  Heart,
  Wallet,
  Gift,
  UserMinus,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  LogOut,
  History,
  Calendar,
  Building2,
  Shield,
  PenTool,
  UserCircle,
  Network,
  ClipboardList,
  FileCheck,
  Calculator,
  Settings,
  Briefcase,
  FileText,
  GraduationCap,
  Target,
  UserSearch,
  MapPin,
  Timer,
  Megaphone,
  Receipt,
  GitBranch,
  CalendarClock,
  CalendarX,
  Fingerprint,
  ShieldCheck,
  Scale,
  Bot,
  Landmark,
  BookOpen,
  TrendingDown,
  TrendingUp,
  Trophy,
  MessageSquareText,
  Activity,
  ShieldAlert,
  HardHat,
  Percent,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useState, memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { useVeComissao } from '@/hooks/useVeComissao';
import { usePWA } from '@/hooks/usePWA';
import { useEmpresas } from '@/hooks/useEmpresas';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { EmpresaSelector } from '@/components/empresa/EmpresaSelector';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { DownloadCloud } from 'lucide-react';

interface MenuItem {
  icon: LucideIcon;
  label: string;
  path: string;
  color: string;
  /** Rota sob AdminRoute: item some do menu para quem não é admin. */
  adminOnly?: boolean;
<<<<<<< HEAD
  /** Item `adminOnly` que o RH também vê (quem tem leitura da folha). */
  tambemRh?: boolean;
  /** Também para quem o administrador autorizou a ajustar comissão. */
  tambemComissao?: boolean;
  /** Permissão exigida pela rota (`PermissionRoute`): sem ela o item some do menu. */
  permissao?: string;
||||||| parent of 3a03288376 (feat(comissao): percentual por cargo e por pessoa, com vigencia e tela propria)
=======
  /** Item `adminOnly` que o papel RH tambem ve. */
  tambemRh?: boolean;
>>>>>>> 3a03288376 (feat(comissao): percentual por cargo e por pessoa, com vigencia e tela propria)
}
interface MenuGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  color: string;
  items: MenuItem[];
}

// Exportado só para teste (`__tests__/AppSidebar.menu.test.ts`): é esta config
// que alimenta o `to` de cada NavLink, e montar o AppSidebar inteiro exigiria
// mockar auth/PWA/notificações/edge functions que não têm mock neste arquivo.
// eslint-disable-next-line react-refresh/only-export-components
export const menuGroups: MenuGroup[] = [
  {
    id: 'principal',
    label: 'Principal',
    icon: LayoutDashboard,
    color: 'text-primary',
    items: [
      { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard', color: 'text-primary' },
      { icon: BarChart3, label: 'Dashboard Executivo', path: '/dashboard-executivo', color: 'text-success' },
      { icon: TrendingUp, label: 'Indicadores de Pessoal', path: '/indicadores-pessoal', color: 'text-warning' },
      {
        icon: Scale,
        label: 'Passivo Trabalhista',
        path: '/passivo-trabalhista',
        color: 'text-destructive',
        permissao: 'folha.read',
      },
      { icon: Users, label: 'Colaboradores', path: '/colaboradores', color: 'text-info' },
      { icon: Network, label: 'Organograma', path: '/organograma', color: 'text-info' },
      { icon: Bot, label: 'Assistente IA', path: '/assistente-ia', color: 'text-primary' },
    ],
  },
  {
    id: 'gestao-pessoas',
    label: 'Gestão de Pessoas',
    icon: Briefcase,
    color: 'text-success',
    items: [
      { icon: UserPlus, label: 'Admissões', path: '/admissoes', color: 'text-success', permissao: 'admissoes.read' },
      { icon: UserPlus, label: 'Onboarding', path: '/onboarding', color: 'text-info', permissao: 'auditoria.read' },
      {
        icon: UserMinus,
        label: 'Desligamentos',
        path: '/desligamentos',
        color: 'text-destructive',
        permissao: 'desligamentos.read',
      },
      { icon: Target, label: 'Avaliação & Performance', path: '/avaliacao', color: 'text-warning' },
      { icon: Trophy, label: 'Premiações', path: '/premiacoes', color: 'text-primary' },

      { icon: GraduationCap, label: 'Treinamentos', path: '/treinamentos', color: 'text-info' },
      {
        icon: UserSearch,
        label: 'Recrutamento',
        path: '/recrutamento',
        color: 'text-success',
        permissao: 'auditoria.read',
      },
      { icon: ClipboardList, label: 'Pesquisas de Clima', path: '/pesquisas-clima', color: 'text-info' },
      { icon: ShieldAlert, label: 'Medidas Disciplinares', path: '/medidas-disciplinares', color: 'text-destructive' },
      {
        icon: Repeat,
        label: 'Reincidência (Analytics)',
        path: '/medidas-disciplinares/analytics',
        color: 'text-destructive',
        adminOnly: true,
      },
      { icon: TrendingUp, label: 'Movimentações', path: '/movimentacoes', color: 'text-info' },
      { icon: Users, label: 'Times', path: '/times', color: 'text-primary' },
      { icon: Scale, label: 'Sindicatos', path: '/sindicatos', color: 'text-warning' },
      { icon: Network, label: 'Lotações', path: '/lotacoes', color: 'text-info' },
    ],
  },
  {
    id: 'tempo-ausencias',
    label: 'Tempo & Ausências',
    icon: Clock,
    color: 'text-info',
    items: [
      { icon: Clock, label: 'Ponto', path: '/ponto', color: 'text-info' },
      {
        icon: ClipboardList,
        label: 'Divergências de Ponto',
        path: '/admin/ponto/divergencias',
        color: 'text-warning',
        adminOnly: true,
      },
      { icon: Timer, label: 'Horas Extras', path: '/horas-extras', color: 'text-warning' },
      { icon: Clock, label: 'Jornadas', path: '/jornadas', color: 'text-primary' },
      { icon: CalendarClock, label: 'Escalas', path: '/escalas', color: 'text-info' },
      { icon: Scale, label: 'Banco de Horas', path: '/banco-horas', color: 'text-info' },
      { icon: CalendarClock, label: 'Turnos & Escalas', path: '/turnos', color: 'text-primary' },
      { icon: Umbrella, label: 'Férias', path: '/ferias', color: 'text-warning' },
      { icon: Heart, label: 'Afastamentos', path: '/afastamentos', color: 'text-destructive' },
      // `/faltas` (FaltasPage, 485 linhas) estava registrada em App.tsx:219 e
      // nao tinha entrada de menu nenhuma — tela pronta e inalcancavel. Nem a
      // branch `muri` tinha: a lacuna e da propria main.
      { icon: CalendarX, label: 'Faltas', path: '/faltas', color: 'text-destructive' },
      { icon: Calendar, label: 'Feriados', path: '/feriados', color: 'text-warning' },
      {
        icon: Fingerprint,
        label: 'Controle de Acesso',
        path: '/controle-acesso',
        color: 'text-primary',
        adminOnly: true,
      },
    ],
  },
  {
    id: 'remuneracao',
    label: 'Remuneração',
    icon: Wallet,
    color: 'text-success',
    items: [
      { icon: Wallet, label: 'Folha de Pagamento', path: '/folha', color: 'text-success', permissao: 'folha.read' },
      { icon: Gift, label: 'Benefícios', path: '/beneficios', color: 'text-warning' },
<<<<<<< HEAD
      {
        icon: Percent,
        label: 'Comissões',
        path: '/comissoes',
        color: 'text-success',
        adminOnly: true,
        tambemRh: true,
        tambemComissao: true,
      },
||||||| parent of 3a03288376 (feat(comissao): percentual por cargo e por pessoa, com vigencia e tela propria)
=======
      { icon: Percent, label: 'Comissões', path: '/comissoes', color: 'text-success', adminOnly: true, tambemRh: true },
>>>>>>> 3a03288376 (feat(comissao): percentual por cargo e por pessoa, com vigencia e tela propria)
      { icon: TrendingDown, label: 'Descontos & Consignados', path: '/descontos', color: 'text-destructive' },
      { icon: Receipt, label: 'Despesas', path: '/despesas', color: 'text-destructive' },
      {
        icon: Landmark,
        label: 'Bancário (CNAB/Pix)',
        path: '/financeiro-bancario',
        color: 'text-info',
        permissao: 'folha.read',
      },
      {
        icon: BookOpen,
        label: 'Contabilidade',
        path: '/contabilidade',
        color: 'text-primary',
        permissao: 'folha.read',
      },
      {
        icon: BookOpen,
        label: 'Canal Contabilidade',
        path: '/contabilidade/canal',
        color: 'text-primary',
        permissao: 'folha.read',
      },
      { icon: FileText, label: 'Holerites', path: '/holerites', color: 'text-info' },
      { icon: BookOpen, label: 'Rubricas', path: '/rubricas', color: 'text-info', permissao: 'folha.read' },
      { icon: TrendingUp, label: 'Provisões', path: '/provisoes', color: 'text-warning', permissao: 'folha.read' },
      {
        icon: ShieldCheck,
        label: 'Compliance Folha',
        path: '/folha/compliance',
        color: 'text-success',
        permissao: 'folha.read',
      },
      // `/obrigacoes-fiscais` (ObrigacoesFiscaisPage, 506 linhas) idem:
      // registrada em App.tsx:266, sem caminho de navegacao.
      {
        icon: FileCheck,
        label: 'Obrigações Fiscais',
        path: '/obrigacoes-fiscais',
        color: 'text-info',
        permissao: 'folha.read',
      },
      { icon: Landmark, label: 'Convênios', path: '/convenios', color: 'text-info' },
      { icon: Gift, label: 'Vales', path: '/vales', color: 'text-warning' },
      { icon: Heart, label: 'Planos de Saúde', path: '/planos-saude', color: 'text-destructive' },
      { icon: ShieldCheck, label: 'Seguros de Vida', path: '/seguros-vida', color: 'text-primary' },
      { icon: Users, label: 'Pensões', path: '/pensoes', color: 'text-muted-foreground' },
    ],
  },
  {
    id: 'estrutura',
    label: 'Estrutura',
    icon: Building2,
    color: 'text-info',
    items: [
      { icon: Building2, label: 'Empresas', path: '/empresas', color: 'text-info', permissao: 'auditoria.read' },
      { icon: Briefcase, label: 'Cargos', path: '/cargos', color: 'text-warning' },
      { icon: TrendingUp, label: 'Cargos & Salários (PCS)', path: '/cargos-salarios', color: 'text-success' },
      { icon: Building2, label: 'Departamentos', path: '/departamentos', color: 'text-info' },
      { icon: Wallet, label: 'Centros de Custo', path: '/centros-custo', color: 'text-warning' },
      { icon: MapPin, label: 'Locais de Trabalho', path: '/locais-trabalho', color: 'text-success' },
    ],
  },
  {
    id: 'documentos',
    label: 'Documentos & Compliance',
    icon: FileText,
    color: 'text-warning',
    items: [
      { icon: FileCheck, label: 'Documentos', path: '/documentos', color: 'text-warning' },
      { icon: FileText, label: 'Gerador de Documentos', path: '/gerador-documentos', color: 'text-info' },
      { icon: PenTool, label: 'Assinaturas', path: '/assinaturas', color: 'text-primary' },
      { icon: FileCheck, label: 'eSocial', path: '/esocial', color: 'text-success', permissao: 'folha.read' },
      { icon: History, label: 'Auditoria', path: '/auditoria', color: 'text-primary', permissao: 'auditoria.read' },
      { icon: ShieldCheck, label: 'LGPD', path: '/lgpd', color: 'text-primary', adminOnly: true },
      {
        icon: Database,
        label: 'Governança de Dados',
        path: '/governanca-dados',
        color: 'text-primary',
        adminOnly: true,
      },
      {
        icon: FileCheck,
        label: 'Contratos Gerados',
        path: '/contratos-gerados',
        color: 'text-success',
        adminOnly: true,
      },
      {
        icon: FileText,
        label: 'Modelos de Contrato',
        path: '/configuracoes/contratos-templates',
        color: 'text-info',
        adminOnly: true,
      },
      { icon: Megaphone, label: 'Canal de Ética', path: '/canal-etica', color: 'text-warning' },
    ],
  },
  {
    id: 'sst',
    label: 'SST / Saúde Ocupacional',
    icon: ShieldCheck,
    color: 'text-success',
    items: [
      {
        icon: LayoutDashboard,
        label: 'Dashboard SST',
        path: '/admin/sst/dashboard',
        color: 'text-success',
        adminOnly: true,
      },
      { icon: Shield, label: 'Visão Geral SST', path: '/sst', color: 'text-success' },
      {
        icon: Building2,
        label: 'Clínicas Parceiras',
        path: '/admin/sst/clinicas',
        color: 'text-info',
        adminOnly: true,
      },
      {
        icon: CalendarClock,
        label: 'Agendamento de Exames',
        path: '/admin/sst/agendamentos',
        color: 'text-info',
        adminOnly: true,
      },
      { icon: FileCheck, label: 'ASO Digital', path: '/admin/sst/aso', color: 'text-primary', adminOnly: true },
      { icon: HardHat, label: 'EPIs', path: '/epis', color: 'text-warning' },
      { icon: Fingerprint, label: 'Fichas de EPI', path: '/admin/sst/epis', color: 'text-warning', adminOnly: true },
      {
        icon: ShieldAlert,
        label: 'Extintores (NR-23)',
        path: '/admin/sst/extintores',
        color: 'text-destructive',
        adminOnly: true,
      },
      {
        icon: FileText,
        label: 'CAT Eletrônica (S-2210)',
        path: '/admin/sst/cat',
        color: 'text-warning',
        adminOnly: true,
      },
      {
        icon: ClipboardList,
        label: 'Regimento Interno',
        path: '/admin/sst/regimento',
        color: 'text-primary',
        adminOnly: true,
      },
      { icon: Heart, label: 'Exames', path: '/exames', color: 'text-destructive' },
    ],
  },
  {
    id: 'administracao',
    label: 'Administração',
    icon: Settings,
    color: 'text-muted-foreground',
    items: [
      { icon: BarChart3, label: 'Relatórios', path: '/relatorios', color: 'text-info' },
      { icon: GitBranch, label: 'Workflows', path: '/workflows', color: 'text-info' },
      { icon: Shield, label: 'SST', path: '/sst', color: 'text-success' },
      {
        icon: Calculator,
        label: 'Rescisão',
        path: '/calculadora-rescisao',
        color: 'text-warning',
        permissao: 'desligamentos.read',
      },
      { icon: Users, label: 'Importação', path: '/importacao', color: 'text-info', permissao: 'colaboradores.create' },
      { icon: Megaphone, label: 'Comunicação Interna', path: '/comunicacao-interna', color: 'text-warning' },
      { icon: Shield, label: 'Usuários', path: '/usuarios', color: 'text-warning', adminOnly: true },
      {
        icon: UserCog,
        label: 'Papéis de Acesso',
        path: '/administracao-papeis',
        color: 'text-warning',
        adminOnly: true,
      },
      {
        icon: Settings,
        label: 'Configurações',
        path: '/configuracoes',
        color: 'text-muted-foreground',
        adminOnly: true,
      },
      { icon: Gift, label: 'Promo Brindes', path: '/promo-brindes', color: 'text-warning' },
      { icon: GitBranch, label: 'Vínculos Promo', path: '/promo-brindes/vinculos', color: 'text-info' },
      { icon: ClipboardList, label: 'Integrações', path: '/integracoes', color: 'text-info' },
      { icon: Activity, label: 'Telemetria', path: '/admin/telemetria', color: 'text-primary', adminOnly: true },
      { icon: ShieldCheck, label: 'Idempotência', path: '/admin/idempotencia', color: 'text-success', adminOnly: true },
      { icon: Activity, label: 'Operação (Painel)', path: '/admin/operacao', color: 'text-primary', adminOnly: true },
      {
        icon: ServerCog,
        label: 'Ambientes e DR',
        path: '/admin/ambientes-dr',
        color: 'text-primary',
        adminOnly: true,
      },
      {
        icon: Wrench,
        label: 'Manutenção e Observabilidade',
        path: '/admin/manutencao',
        color: 'text-primary',
        adminOnly: true,
      },
      {
        icon: ShieldAlert,
        label: 'Segurança (Alertas)',
        path: '/admin/security',
        color: 'text-destructive',
        adminOnly: true,
      },
      {
        icon: Activity,
        label: 'Diagnóstico da Migração',
        path: '/admin/diagnostico-migracao',
        color: 'text-muted-foreground',
        adminOnly: true,
      },
      {
        icon: Database,
        label: 'Backup e Exportação',
        path: '/backup',
        color: 'text-info',
        adminOnly: true,
      },
    ],
  },
];

// eslint-disable-next-line react-refresh/only-export-components
export function filtrarMenu(
  grupos: MenuGroup[],
  isAdmin: boolean,
  pode: (resource: string, action: string) => boolean,
  veComissao = false
): MenuGroup[] {
  if (isAdmin) return grupos;
  return grupos
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.adminOnly)
          return (item.tambemRh === true && pode('folha', 'read')) || (item.tambemComissao === true && veComissao);
        if (!item.permissao) return true;
        const [resource, action] = item.permissao.split('.');
        return pode(resource, action);
      }),
    }))
    .filter((group) => group.items.length > 0);
}

const portalItem: MenuItem = { icon: UserCircle, label: 'Meu Portal', path: '/portal', color: 'text-success' };

interface AppSidebarProps {
  onSearchOpen?: () => void;
  /** E124: controlado pelo MainLayout para a coluna e o menu recolherem juntos. */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}

const SidebarMenuItem = memo(function SidebarMenuItem({
  item,
  isActive,
  collapsed,
}: {
  item: MenuItem;
  isActive: boolean;
  collapsed: boolean;
}) {
  // Etapa 105 do QA: o prefetch daqui nunca buscou nada. Os dois QueryClient do
  // app nao definem queryFn padrao e as chaves ['dashboard-stats'] e
  // ['colaboradores'] nao existem como query real (o dashboard usa chave
  // propria), entao a chamada ficava pendurada sem emitir requisicao.
  // Removido em vez de inventar consulta nova; para voltar, passar o queryFn
  // real da tela que consome a chave.

  const content = (
    <NavLink
      to={item.path}
      className={cn(
        'flex items-center gap-3 px-3 py-1.5 rounded-lg transition-all duration-200 group',
        isActive
          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
          : 'text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground',
        collapsed && 'justify-center px-2'
      )}
    >
      <item.icon
        className={cn(
          'w-4 h-4 shrink-0 transition-colors',
          isActive ? item.color : 'text-sidebar-foreground group-hover:' + item.color
        )}
      />
      {!collapsed && (
        <>
          <span className={cn('text-control leading-snug truncate flex-1', isActive ? 'font-medium' : 'font-normal')}>
            {item.label}
          </span>
          {item.path === '/colaboradores' && <ColaboradoresCount />}
          {item.path === '/admin/security' && <SecurityAlertsCount />}
          {isActive && <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />}
        </>
      )}
    </NavLink>
  );
  if (collapsed) {
    return (
      <Tooltip delayDuration={0}>
        <TooltipTrigger asChild>{content}</TooltipTrigger>
        <TooltipContent side="right" className="font-medium">
          {item.label}
        </TooltipContent>
      </Tooltip>
    );
  }
  return content;
});

const SidebarMenuGroup = memo(function SidebarMenuGroup({
  group,
  collapsed,
  currentPath,
  isOpen,
  onToggle,
}: {
  group: MenuGroup;
  collapsed: boolean;
  currentPath: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const hasActiveItem = group.items.some((item) => currentPath.startsWith(item.path));
  const GroupIcon = group.icon;

  if (collapsed) {
    return (
      <div className="space-y-1">
        {group.items.map((item) => (
          <SidebarMenuItem
            key={item.path}
            item={item}
            isActive={currentPath.startsWith(item.path)}
            collapsed={collapsed}
          />
        ))}
      </div>
    );
  }

  return (
    <Collapsible open={isOpen} onOpenChange={onToggle}>
      <CollapsibleTrigger asChild>
        <button
          className={cn(
            'flex items-center gap-3 w-full px-3 py-1.5 rounded-lg transition-all duration-200 group',
            'text-sidebar-foreground hover:bg-sidebar-accent/30',
            hasActiveItem && 'bg-sidebar-accent/20'
          )}
        >
          <GroupIcon
            className={cn(
              'w-4 h-4 shrink-0 transition-colors',
              hasActiveItem ? group.color : 'text-sidebar-foreground/70'
            )}
          />
          <span
            className={cn(
              'text-overline font-medium flex-1 text-left',
              hasActiveItem ? 'text-sidebar-foreground' : 'text-sidebar-foreground/70'
            )}
          >
            {group.label}
          </span>
          <ChevronDown
            className={cn(
              'w-4 h-4 text-sidebar-foreground/50 transition-transform duration-200',
              isOpen && 'rotate-180'
            )}
          />
          {hasActiveItem && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pl-4 space-y-0.5 mt-1 animate-accordion-down">
        {group.items.map((item) => (
          <SidebarMenuItem key={item.path} item={item} isActive={currentPath.startsWith(item.path)} collapsed={false} />
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
});

const ColaboradoresCount = memo(function ColaboradoresCount() {
  const { empresaAtual } = useEmpresas();
  // QA 158 (HK-18): o badge somava ativos de todas as empresas do usuário.
  const { data: count, isLoading } = useQuery({
    queryKey: ['sidebar-colaboradores-count', empresaAtual?.id],
    queryFn: async () => {
      const { count } = await supabase
        .from('v_colaboradores_pii_projetada')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'ativo')
        .eq('empresa_id', empresaAtual!.id);
      return count || 0;
    },
    enabled: !!empresaAtual?.id,
    staleTime: 60000,
  });

  if (isLoading || !count) return null;

  return (
    <span className="ml-auto bg-primary/10 text-primary text-overline font-medium px-1.5 py-0.5 rounded-full ring-1 ring-primary/20">
      {count}
    </span>
  );
});

const SecurityAlertsCount = memo(function SecurityAlertsCount() {
  const queryClient = useQueryClient();
  const queryKey = ['sidebar-security-alerts-count'];

  const { data: count } = useQuery({
    queryKey,
    queryFn: async () => {
      // `security_alerts` permanece na denylist da bridge. O contador usa a
      // RPC admin-only (SECURITY DEFINER + has_role interno) e nunca expõe a
      // tabela sensível ao gateway genérico.
      const { data, error } = await supabase.rpc('get_security_alerts_summary', { _limit: 100 });
      if (error) return 0; // RLS/permissão → some silenciosamente
      // A RPC é deliberadamente limitada a 100 linhas. O render abaixo
      // transforma 100 em `99+`, preservando a informação de que o backlog
      // é maior que o valor enumerado em vez de apresentar um total falso.
      return Array.isArray(data) ? Math.min(data.length, 100) : 0;
    },
    staleTime: 30_000,
    refetchInterval: 60_000, // fallback caso realtime caia
    retry: false,
  });

  // Realtime: invalida contador e página de alertas ao detectar mudança
  useEffect(() => {
    const channel = supabase
      .channel(`sidebar-security-alerts-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'security_alerts' }, () => {
        queryClient.invalidateQueries({ queryKey });
        queryClient.invalidateQueries({ queryKey: ['admin-security-alerts'] });
        queryClient.invalidateQueries({ queryKey: ['security_alerts'] });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient]);

  if (!count) return null;

  return (
    <span className="ml-auto bg-destructive/10 text-destructive text-overline font-medium px-1.5 py-0.5 rounded-full ring-1 ring-destructive/30 animate-pulse">
      {count > 99 ? '99+' : count}
    </span>
  );
});

const SystemStatus = memo(function SystemStatus({ collapsed }: { collapsed: boolean }) {
  const { data: isHealthy, isLoading } = useQuery({
    queryKey: ['system-health'],
    queryFn: async () => {
      try {
        await edgeFunctionsService.checkExternalDb();
        return true;
      } catch (e) {
        return false;
      }
    },
    refetchInterval: 60000, // Cada 1 minuto
  });

  if (collapsed) {
    return (
      <Tooltip delayDuration={0}>
        <TooltipTrigger asChild>
          <div
            className={cn(
              'w-2 h-2 rounded-full',
              isLoading ? 'bg-muted animate-pulse' : isHealthy ? 'bg-success' : 'bg-destructive'
            )}
          />
        </TooltipTrigger>
        <TooltipContent side="right">
          {isLoading ? 'Verificando...' : isHealthy ? 'Sistema Online' : 'Problemas na Conexão'}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-sidebar-accent/10 border border-sidebar-border/30">
      <div
        className={cn(
          'w-1.5 h-1.5 rounded-full',
          isLoading
            ? 'bg-muted animate-pulse'
            : isHealthy
              ? 'bg-success'
              : 'bg-destructive shadow-[0_0_8px_rgba(239,68,68,0.5)]'
        )}
      />
      <span className="text-overline font-medium text-muted-foreground">
        {isLoading ? 'Verificando...' : isHealthy ? 'Sistemas Online' : 'Erro de Conexão'}
      </span>
    </div>
  );
});

export function AppSidebar({ onSearchOpen, collapsed = false, onToggleCollapsed }: AppSidebarProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    menuGroups.forEach((group) => {
      initial[group.id] = true;
    });
    return initial;
  });
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut, isAdmin } = useAuth();
<<<<<<< HEAD
  const { pode } = usePermissions();
  const veComissao = useVeComissao(!!user && !isAdmin && !pode('folha', 'read'));
  const visibleGroups = useMemo(() => filtrarMenu(menuGroups, isAdmin, pode, veComissao), [isAdmin, pode, veComissao]);
||||||| parent of 3a03288376 (feat(comissao): percentual por cargo e por pessoa, com vigencia e tela propria)
  const visibleGroups = useMemo(
    () =>
      isAdmin
        ? menuGroups
        : menuGroups
            .map((group) => ({ ...group, items: group.items.filter((item) => !item.adminOnly) }))
            .filter((group) => group.items.length > 0),
    [isAdmin]
  );
=======
  const ehRh = user?.roles?.includes('rh') ?? false;
  const visibleGroups = useMemo(
    () =>
      isAdmin
        ? menuGroups
        : menuGroups
            .map((group) => ({ ...group, items: group.items.filter((i) => !i.adminOnly || (i.tambemRh && ehRh)) }))
            .filter((group) => group.items.length > 0),
    [isAdmin, ehRh]
  );
>>>>>>> 3a03288376 (feat(comissao): percentual por cargo e por pessoa, com vigencia e tela propria)
  const { isInstallable, installApp } = usePWA();

  const handleLogout = async () => {
    try {
      await signOut();
      toast.success('Logout realizado com sucesso');
      navigate('/login');
    } catch (e: unknown) {
      toast.error(safeErrorMessage(e, 'Erro ao encerrar sessão.'));
    }
  };

  const toggleGroup = useCallback((groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  }, []);
  const getInitials = (name: string) =>
    name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  const currentPath = location.pathname;
  const navRef = useRef<HTMLElement>(null);

  const itemAtivo = useMemo(() => {
    const itens = visibleGroups.flatMap((g) => g.items.map((i) => ({ path: i.path, grupoId: g.id })));
    return itens
      .filter((i) => currentPath === i.path || currentPath.startsWith(`${i.path}/`))
      .sort((a, b) => b.path.length - a.path.length)[0];
  }, [visibleGroups, currentPath]);

  // E122: rola o menu até o item da tela aberta, sem fechar nem reordenar grupos.
  useEffect(() => {
    const alvo = itemAtivo;
    if (!alvo) return;

    const frame = requestAnimationFrame(() => {
      const link = navRef.current?.querySelector<HTMLElement>(`a[href="${alvo.path}"]`);
      link?.scrollIntoView?.({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [currentPath, collapsed, itemAtivo]);

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          'h-screen bg-sidebar border-r border-sidebar-border flex flex-col transition-[width] duration-base ease-out',
          collapsed ? 'w-16' : 'w-64'
        )}
      >
        {/* Header */}
        <div className="p-3 border-b border-sidebar-border flex flex-col gap-2">
          <div className="flex items-center justify-between">
            {!collapsed && (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center shadow-md">
                  <Users className="w-4 h-4 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-heading font-medium text-foreground">TIME | PROMO BRINDES</h1>
                  <p className="text-overline normal-case tracking-normal text-muted-foreground">Gestão de Pessoas</p>
                </div>
              </div>
            )}
            <div className="flex items-center gap-0.5">
              {!collapsed && <NotificationBell />}
              {!collapsed && <ThemeToggle />}
              {onToggleCollapsed && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onToggleCollapsed}
                  className="h-8 w-8 hover:bg-sidebar-accent"
                  aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
                  aria-expanded={!collapsed}
                  title={collapsed ? 'Expandir menu' : 'Recolher menu'}
                >
                  {collapsed ? (
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  ) : (
                    <ChevronLeft className="h-4 w-4" aria-hidden />
                  )}
                </Button>
              )}
            </div>
          </div>
          {!collapsed && (
            <div className="pt-1">
              <EmpresaSelector />
            </div>
          )}
        </div>

        {/* Search */}
        <div className="px-2 py-2">
          <Button
            variant="outline"
            className={cn(
              'w-full justify-start gap-2 text-muted-foreground hover:text-foreground bg-sidebar-accent/30 border-sidebar-border',
              collapsed && 'justify-center px-0'
            )}
            onClick={onSearchOpen}
          >
            <Search className="h-4 w-4 shrink-0" />
            {!collapsed && (
              <>
                <span className="flex-1 text-left text-body">Buscar...</span>
                <kbd className="hidden md:inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-overline font-medium text-muted-foreground">
                  <span className="text-xs">⌘</span>K
                </kbd>
              </>
            )}
          </Button>
        </div>

        {/* Portal */}
        <div className="px-2 pb-2">
          <SidebarMenuItem item={portalItem} isActive={currentPath === portalItem.path} collapsed={collapsed} />
        </div>
        <div className="mx-3 h-px bg-sidebar-border" />

        {/* Navigation */}
        <nav ref={navRef} className="flex-1 p-2 space-y-1 overflow-y-auto scrollbar-thin">
          {visibleGroups.map((group) => (
            <SidebarMenuGroup
              key={group.id}
              group={group}
              collapsed={collapsed}
              currentPath={currentPath}
              isOpen={(openGroups[group.id] ?? true) || itemAtivo?.grupoId === group.id}
              onToggle={() => toggleGroup(group.id)}
            />
          ))}
        </nav>

        <div className="px-3 py-2 space-y-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              window.location.href =
                'mailto:suporte@promobrindes.com.br?subject=' +
                encodeURIComponent('Feedback — Departamento Pessoal V3');
            }}
            className={cn(
              'w-full gap-2 text-muted-foreground hover:text-primary rounded-xl',
              collapsed && 'px-0 justify-center'
            )}
          >
            <MessageSquareText className="h-4 w-4" />
            {!collapsed && 'Dar Feedback'}
          </Button>
          {isInstallable && (
            <Button
              variant="outline"
              size="sm"
              onClick={installApp}
              className={cn(
                'w-full mb-2 gap-2 border-primary/30 text-primary hover:bg-primary/10 rounded-xl',
                collapsed && 'px-0 justify-center'
              )}
            >
              <DownloadCloud className="h-4 w-4" />
              {!collapsed && 'Instalar App'}
            </Button>
          )}
          <SystemStatus collapsed={collapsed} />
        </div>

        {/* Footer */}
        <div className={cn('border-t border-sidebar-border transition-all duration-200', collapsed ? 'p-2' : 'p-3')}>
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                  <NavLink
                    to="/perfil"
                    className={cn(
                      'w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center transition-colors',
                      location.pathname === '/perfil' && 'ring-2 ring-primary'
                    )}
                  >
                    <span className="text-caption font-medium text-primary">
                      {user?.name ? getInitials(user.name) : '??'}
                    </span>
                  </NavLink>
                </TooltipTrigger>
                <TooltipContent side="right">{user?.name || user?.email || 'Perfil'}</TooltipContent>
              </Tooltip>
              <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    aria-label="Sair da conta"
                    title="Sair da conta"
                    onClick={handleLogout}
                  >
                    <LogOut className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">Sair</TooltipContent>
              </Tooltip>
            </div>
          ) : (
            <div className="space-y-2">
              <NavLink
                to="/perfil"
                className={cn(
                  'flex items-center gap-3 p-2 rounded-lg transition-colors',
                  location.pathname === '/perfil' ? 'bg-sidebar-accent' : 'hover:bg-sidebar-accent/50'
                )}
              >
                <div className="w-9 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center ring-2 ring-primary/20">
                  <span className="text-caption font-medium text-primary">
                    {user?.name ? getInitials(user.name) : '??'}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-body font-medium text-foreground truncate">
                    {user?.name || user?.email || 'Carregando...'}
                  </p>
                  <p className="text-caption text-muted-foreground truncate">Usuário</p>
                </div>
              </NavLink>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                onClick={handleLogout}
              >
                <LogOut className="w-4 h-4" />
                Sair do Sistema
              </Button>
            </div>
          )}
        </div>
      </aside>
    </TooltipProvider>
  );
}
