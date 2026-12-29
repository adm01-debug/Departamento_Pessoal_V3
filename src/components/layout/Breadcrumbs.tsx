import { cn } from '@/lib/utils';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { motion } from 'framer-motion';
import { menuGroups } from './AppSidebar';

const routeLabels: Record<string, string> = {
  dashboard: 'Dashboard',
  colaboradores: 'Colaboradores',
  novo: 'Novo',
  editar: 'Editar',
  detalhes: 'Detalhes',
  empresas: 'Empresas',
  nova: 'Nova',
  folha: 'Folha de Pagamento',
  calcular: 'Calcular',
  ferias: 'Férias',
  ponto: 'Ponto Eletrônico',
  beneficios: 'Benefícios',
  relatorios: 'Relatórios',
  esocial: 'eSocial',
  configuracoes: 'Configurações',
  'design-system': 'Design System',
  admissoes: 'Admissões',
  afastamentos: 'Afastamentos',
  cargos: 'Cargos',
  departamentos: 'Departamentos',
  desligamentos: 'Desligamentos',
  documentos: 'Documentos',
  auditoria: 'Auditoria',
  feriados: 'Feriados',
  usuarios: 'Usuários',
  perfil: 'Perfil',
  notificacoes: 'Notificações',
  integracoes: 'Integrações',
  backup: 'Backup',
  organograma: 'Organograma',
  portal: 'Portal',
  avaliacao: 'Avaliação',
  treinamentos: 'Treinamentos',
  recrutamento: 'Recrutamento',
  onboarding: 'Onboarding',
  assinaturas: 'Assinaturas',
  'horas-extras': 'Horas Extras',
  'locais-trabalho': 'Locais de Trabalho',
  'pesquisas-clima': 'Pesquisas de Clima',
  workflows: 'Workflows',
  turnos: 'Turnos',
  comunicacao: 'Comunicação Interna',
  despesas: 'Despesas',
  'controle-acesso': 'Controle de Acesso',
  lgpd: 'LGPD',
  'banco-horas': 'Banco de Horas',
  epis: 'EPIs',
  faltas: 'Faltas',
  'medidas-disciplinares': 'Medidas Disciplinares',
  jornadas: 'Jornadas',
  'centros-custo': 'Centros de Custo',
  times: 'Times',
  movimentacoes: 'Movimentações',
  sindicatos: 'Sindicatos',
  'obrigacoes-fiscais': 'Obrigações Fiscais',
  'planos-saude': 'Planos de Saúde',
  'canal-etica': 'Canal de Ética',
  convenios: 'Convênios',
  escalas: 'Escalas',
  'seguros-vida': 'Seguros de Vida',
  pensoes: 'Pensões',
  vales: 'Vales',
  exames: 'Exames',
  holerites: 'Holerites',
  lotacoes: 'Lotações',
  contratacao: 'Contratação',
  programacao: 'Programação',
};

// E126: trilha com os nomes do menu e sem links para rotas inexistentes.
const menuMapa = (() => {
  const mapa = new Map<string, { rotulo: string; grupo: string }>();
  menuGroups.forEach((grupo) => {
    grupo.items.forEach((item) => {
      if (!mapa.has(item.path)) mapa.set(item.path, { rotulo: item.label, grupo: grupo.label });
    });
  });
  return mapa;
})();

function ehIdOpaco(seg: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seg) || /^\d+$/.test(seg);
}

interface Crumb {
  path: string;
  label: string;
  link: boolean;
  isLast: boolean;
}

// exportado só para teste (mesmo motivo de menuGroups em AppSidebar)
// eslint-disable-next-line react-refresh/only-export-components
export function montarTrilha(segments: string[]): Crumb[] {
  const caminho = '/' + segments.join('/');

  // /admin/<área>/<tela>: os níveis antes do último viram um único item com o grupo do menu.
  if (segments[0] === 'admin' && segments.length >= 2) {
    const doMenu = menuMapa.get(caminho);
    if (doMenu) {
      // /admin/sst/aso -> item do menu /admin/sst/dashboard pertence ao grupo "SST / Saúde Ocupacional";
      // /admin/telemetria -> grupo "Administração". Prefere o prefixo mais específico.
      const grupo =
        [...menuMapa.entries()]
          .filter(([p]) => p.startsWith(`/${segments[0]}/${segments[1]}/`))
          .map(([, v]) => v.grupo)[0] ?? 'Administração';
      return [
        { path: '/' + segments[0], label: grupo, link: false, isLast: false },
        { path: caminho, label: doMenu.rotulo, link: false, isLast: true },
      ];
    }
  }

  const prefixoReal = [...menuMapa.keys()]
    .filter((p) => caminho.startsWith(`${p}/`))
    .sort((a, b) => b.length - a.length)[0];
  const crumbs: Crumb[] = [];
  // grupo do menu que contém este caminho: /admin/sst/aso -> "SST / Saúde Ocupacional"
  // (itens de raiz como /sst e /relatorios não definem grupo; quem define é /sst/x, /admin/x)
  const prefixoGrupo = [...menuMapa.entries()]
    .filter(([p]) => caminho.startsWith(`${p}/`) && p !== prefixoReal)
    .sort((a, b) => b[0].length - a[0].length)[0];
  if (prefixoGrupo && segments[0] === 'admin') {
    crumbs.push({ path: prefixoGrupo[1].grupo, label: prefixoGrupo[1].grupo, link: false, isLast: false });
  }
  segments.forEach((seg, i) => {
    const path = '/' + segments.slice(0, i + 1).join('/');
    const isLast = i === segments.length - 1;
    if (prefixoGrupo && segments[0] === 'admin' && i === 0) return; // já representado pelo grupo
    const doMenu = menuMapa.get(path);

    if (doMenu) {
      crumbs.push({ path, label: doMenu.rotulo, link: !isLast, isLast });
      return;
    }
    const paiConhecido =
      i > 0 && (menuMapa.has('/' + segments.slice(0, i).join('/')) || !!routeLabels[segments[i - 1]]);
    if (ehIdOpaco(seg) || (paiConhecido && !routeLabels[seg])) {
      crumbs.push({ path, label: 'Detalhes', link: false, isLast });
      return;
    }
    const rotulo = routeLabels[seg] || seg.charAt(0).toUpperCase() + seg.slice(1).replace(/-/g, ' ');
    crumbs.push({ path, label: rotulo, link: false, isLast });
  });
  return crumbs;
}

export function Breadcrumbs({ className }: { className?: string }) {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);

  if (segments.length <= 1) return null;

  const crumbs = montarTrilha(segments);

  return (
    <motion.nav
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
      className={cn('flex items-center gap-1 text-caption font-body', className)}
      aria-label="Breadcrumb"
    >
      <Link
        to="/dashboard"
        className="text-muted-foreground hover:text-foreground transition-colors"
        aria-label="Início"
      >
        <Home className="h-3.5 w-3.5" />
      </Link>

      {crumbs.map((crumb, i) => (
        <span key={crumb.path} className="flex min-w-0 items-center gap-1">
          <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
          {crumb.link ? (
            <Link
              to={crumb.path}
              title={crumb.label}
              className="max-w-48 truncate text-muted-foreground hover:text-foreground transition-colors"
            >
              {' '}
              {crumb.label}
            </Link>
          ) : (
            <span
              title={crumb.label}
              className={cn('max-w-48 truncate', crumb.isLast && 'text-foreground font-medium')}
            >
              {crumb.label}
            </span>
          )}
        </span>
      ))}
    </motion.nav>
  );
}
