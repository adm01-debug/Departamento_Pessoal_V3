import { Routes, Route, Navigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AdminRoute } from '@/components/AdminRoute';
import { PermissionRoute } from '@/components/PermissionRoute';
import { RouteErrorBoundary, clearChunkReloadGuard } from '@/components/RouteErrorBoundary';
import { lazy, Suspense, useEffect } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useSessionTimeout } from '@/hooks/useSessionTimeout';
import { useSecureVisibility } from '@/hooks/useSecureVisibility';
import { useSecurityMonitor } from '@/hooks/useSecurityMonitor';
import { useEmpresaTabSync } from '@/hooks/useEmpresaTabSync';
import { useStaggerCards } from '@/hooks/use-stagger-cards';

// Core pages with optimized pre-loading
import LoginPage from '@/pages/LoginPage';
import DashboardPage from '@/pages/DashboardPage';
import AuthCallbackPage from '@/pages/AuthCallbackPage';
import RedefinirSenhaPage from '@/pages/RedefinirSenhaPage';

// Lazy-loaded pages
const ColaboradoresPage = lazy(() => import('@/pages/ColaboradoresPage'));
const ColaboradorFormPage = lazy(() => import('@/pages/ColaboradorFormPage'));
const ColaboradorDetalhesPage = lazy(() => import('@/pages/ColaboradorDetalhesPage'));
const EmpresasPage = lazy(() => import('@/pages/EmpresasPage'));
const EmpresaFormPage = lazy(() => import('@/pages/EmpresaFormPage'));
const FolhaPage = lazy(() => import('@/pages/FolhaPage'));
const FolhaPagamentoPage = lazy(() => import('@/pages/FolhaPagamentoPage'));
const FolhaCompliancePage = lazy(() => import('@/pages/FolhaCompliancePage'));
const FeriasPage = lazy(() => import('@/pages/FeriasPage'));
const FeriasProgramacaoPage = lazy(() => import('@/pages/FeriasProgramacaoPage'));
const PontoPage = lazy(() => import('@/pages/PontoPage'));
const BeneficiosPage = lazy(() => import('@/pages/BeneficiosPage'));
const BeneficioFormPage = lazy(() => import('@/pages/BeneficioFormPage'));
const RelatoriosPage = lazy(() => import('@/pages/RelatoriosPage'));
const ESocialPage = lazy(() => import('@/pages/ESocialPage'));
const ConfiguracoesPage = lazy(() => import('@/pages/ConfiguracoesPage'));
const DesignSystemPage = lazy(() => import('@/pages/DesignSystemPage'));
const AdmissoesPage = lazy(() => import('@/pages/AdmissoesPage'));
const AfastamentosPage = lazy(() => import('@/pages/AfastamentosPage'));
const CargosPage = lazy(() => import('@/pages/CargosPage'));
const PlanoCargosSalariosPage = lazy(() => import('@/pages/PlanoCargosSalariosPage'));
const DepartamentosPage = lazy(() => import('@/pages/DepartamentosPage'));
const DesligamentosPage = lazy(() => import('@/pages/DesligamentosPage'));
const DocumentosPage = lazy(() => import('@/pages/DocumentosPage'));
const AuditoriaPage = lazy(() => import('@/pages/AuditoriaPage'));
const FeriadosPage = lazy(() => import('@/pages/FeriadosPage'));
const UsuariosPage = lazy(() => import('@/pages/UsuariosPage'));
const PerfilPage = lazy(() => import('@/pages/PerfilPage'));
const NotificacoesPage = lazy(() => import('@/pages/NotificacoesPage'));
const IntegracoesPage = lazy(() => import('@/pages/IntegracoesPage'));
const BackupPage = lazy(() => import('@/pages/BackupPage'));
const OrganogramaPage = lazy(() => import('@/pages/OrganogramaPage'));
const PortalPage = lazy(() => import('@/pages/PortalPage'));
const AvaliacaoPage = lazy(() => import('@/pages/AvaliacaoPage'));
const NineBoxPreviewPage = lazy(() => import('@/pages/NineBoxPreviewPage'));
const TreinamentosPage = lazy(() => import('@/pages/TreinamentosPage'));
const RecrutamentoPage = lazy(() => import('@/pages/RecrutamentoPage'));
const ContratacaoPage = lazy(() => import('@/pages/ContratacaoPage'));
const AssinarContratoPage = lazy(() => import('@/pages/AssinarContratoPage'));
const VerificarContratoPage = lazy(() => import('@/pages/VerificarContratoPage'));
const CienciaMedidaPage = lazy(() => import('@/pages/CienciaMedidaPage'));

const OnboardingPage = lazy(() => import('@/pages/OnboardingPage'));
const AssinaturasPage = lazy(() => import('@/pages/AssinaturasPage'));
const HorasExtrasPage = lazy(() => import('@/pages/HorasExtrasPage'));
const LocaisTrabalhoPage = lazy(() => import('@/pages/LocaisTrabalhoPage'));
const PesquisasClimaPage = lazy(() => import('@/pages/PesquisasClimaPage'));
const WorkflowsPage = lazy(() => import('@/pages/WorkflowsPage'));
const TurnosPage = lazy(() => import('@/pages/TurnosPage'));
const ComunicacaoInternaPage = lazy(() => import('@/pages/ComunicacaoInternaPage'));
const DespesasPage = lazy(() => import('@/pages/DespesasPage'));
const ControleAcessoPage = lazy(() => import('@/pages/ControleAcessoPage'));
const LGPDPage = lazy(() => import('@/pages/LGPDPage'));
const BancoHorasPage = lazy(() => import('@/pages/BancoHorasPage'));
const FaltasPage = lazy(() => import('@/pages/FaltasPage'));
const MedidasDisciplinaresPage = lazy(() => import('@/pages/MedidasDisciplinaresPage'));
const JornadasPage = lazy(() => import('@/pages/JornadasPage'));
const CentrosCustoPage = lazy(() => import('@/pages/CentrosCustoPage'));
const TimesPage = lazy(() => import('@/pages/TimesPage'));
const PromoBrindesPage = lazy(() => import('@/pages/PromoBrindesPage'));
const VinculosPromoPage = lazy(() => import('@/pages/VinculosPromoPage'));
const MovimentacoesPage = lazy(() => import('@/pages/MovimentacoesPage'));
const SindicatosPage = lazy(() => import('@/pages/SindicatosPage'));
const ObrigacoesFiscaisPage = lazy(() => import('@/pages/ObrigacoesFiscaisPage'));
const PlanosSaudePage = lazy(() => import('@/pages/PlanosSaudePage'));
const CanalEticaPage = lazy(() => import('@/pages/CanalEticaPage'));
const ConveniosPage = lazy(() => import('@/pages/ConveniosPage'));
const EscalasPage = lazy(() => import('@/pages/EscalasPage'));
const SegurosVidaPage = lazy(() => import('@/pages/SegurosVidaPage'));
const PensoesPage = lazy(() => import('@/pages/PensoesPage'));
const ValesPage = lazy(() => import('@/pages/ValesPage'));
const DescontosPage = lazy(() => import('@/pages/DescontosPage'));
const ExamesPage = lazy(() => import('@/pages/ExamesPage'));
const HoleritesPage = lazy(() => import('@/pages/HoleritesPage'));
const LotacoesPage = lazy(() => import('@/pages/LotacoesPage'));
const AssistenteIAPage = lazy(() => import('@/pages/AssistenteIAPage'));
const GeradorDocumentosPage = lazy(() => import('@/pages/GeradorDocumentosPage'));
const SSTPage = lazy(() => import('@/pages/SSTPage'));
const EPIsPage = lazy(() => import('@/pages/EPIsPage'));
const CalculadoraRescisaoPage = lazy(() => import('@/pages/CalculadoraRescisaoPage'));
const ImportacaoPage = lazy(() => import('@/pages/ImportacaoPage'));
const DashboardExecutivoPage = lazy(() => import('@/pages/DashboardExecutivoPage'));
const IndicadoresPessoalPage = lazy(() => import('@/pages/IndicadoresPessoalPage'));
const AdminTelemetriaPage = lazy(() => import('@/pages/AdminTelemetriaPage'));
const AdminIdempotenciaPage = lazy(() => import('@/pages/AdminIdempotenciaPage'));
const AdminOperacaoPage = lazy(() => import('@/pages/AdminOperacaoPage'));
const AdminSecurityPage = lazy(() => import('@/pages/AdminSecurityPage'));
const AdminPontoDivergenciasPage = lazy(() => import('@/pages/AdminPontoDivergenciasPage'));
const AdminClinicasPartnersPage = lazy(() => import('@/pages/AdminClinicasPartnersPage'));
const AdminAgendamentoExamesPage = lazy(() => import('@/pages/AdminAgendamentoExamesPage'));
const AdminAsoWorkflowPage = lazy(() => import('@/pages/AdminAsoWorkflowPage'));
const AdminSstDashboardPage = lazy(() => import('@/pages/AdminSstDashboardPage'));
const AdminEpisFichasPage = lazy(() => import('@/pages/AdminEpisFichasPage'));
const AdminExtintoresPage = lazy(() => import('@/pages/AdminExtintoresPage'));
const AdminCatPage = lazy(() => import('@/pages/AdminCatPage'));
const AdminRegimentoInternoPage = lazy(() => import('@/pages/AdminRegimentoInternoPage'));
const AdminDiagnosticoMigracaoPage = lazy(() => import('@/pages/AdminDiagnosticoMigracaoPage'));
const RubricasPage = lazy(() => import('@/pages/RubricasPage'));
const ProvisoesPage = lazy(() => import('@/pages/ProvisoesPage'));
const PassivoTrabalhistaPage = lazy(() => import('@/pages/PassivoTrabalhistaPage'));
const FinanceiroBancarioPage = lazy(() => import('@/pages/FinanceiroBancarioPage'));
const ContabilidadePage = lazy(() => import('@/pages/ContabilidadePage'));
const CanalContabilidadePage = lazy(() => import('@/pages/CanalContabilidadePage'));
const SegurancaPage = lazy(() => import('@/pages/SegurancaPage'));
const PontoKioskPage = lazy(() => import('@/pages/PontoKioskPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
const PremiacoesPage = lazy(() => import('@/pages/PremiacoesPage'));
const ContratoTemplatesPage = lazy(() => import('@/pages/ContratoTemplatesPage'));
const ContratosGeradosPage = lazy(() => import('@/pages/ContratosGeradosPage'));
const GovernancaDadosPage = lazy(() => import('@/pages/GovernancaDadosPage'));
const AmbientesDrPage = lazy(() => import('@/pages/AmbientesDrPage'));
const AdministracaoPapeisPage = lazy(() => import('@/pages/AdministracaoPapeisPage'));
const MedidasAnalyticsPage = lazy(() => import('@/pages/MedidasAnalyticsPage'));
const AdminManutencaoObservabilidadePage = lazy(() => import('@/pages/AdminManutencaoObservabilidadePage'));

function PageLoader() {
  return (
    <div className="flex flex-col space-y-6 p-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center mb-6">
        <div className="space-y-3">
          <Skeleton className="h-9 w-64 rounded-xl bg-muted/50" />
          <Skeleton className="h-4 w-40 rounded-lg bg-muted/30" />
        </div>
        <div className="flex gap-3">
          <Skeleton className="h-10 w-28 rounded-xl bg-muted/40" />
          <Skeleton className="h-10 w-36 rounded-xl bg-primary/20" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="p-4 rounded-2xl border border-border/20 bg-card/30 space-y-3">
            <Skeleton className="h-4 w-24 bg-muted/40" />
            <Skeleton className="h-8 w-16 bg-muted/60" />
            <Skeleton className="h-3 w-32 bg-muted/20" />
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-4 mb-2">
          <Skeleton className="h-8 w-32 rounded-lg bg-muted/40" />
          <Skeleton className="h-8 w-32 rounded-lg bg-muted/20" />
        </div>
        <Skeleton className="h-[400px] w-full rounded-2xl border border-border/10 bg-card/20" />
      </div>
    </div>
  );
}

function RotaCarregada({ children }: { children: React.ReactNode }) {
  // Chunk carregado: libera o guard de reload para que uma falha futura (outro
  // deploy, outra rota) ainda consiga se auto-recuperar uma vez.
  useEffect(() => clearChunkReloadGuard(), []);
  return <>{children}</>;
}

function LazyPage({ Component }: { Component: React.LazyExoticComponent<() => React.ReactElement | null> }) {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <RotaCarregada>
          <Component />
        </RotaCarregada>
      </Suspense>
    </RouteErrorBoundary>
  );
}

export default function App() {
  useSessionTimeout();
  useSecureVisibility();
  useSecurityMonitor();
  // Etapa 318: troca de empresa ativa numa aba se propaga para as outras.
  // Uma chamada so: duplicado, o hook registrava dois listeners e cada troca
  // de empresa era aplicada duas vezes na mesma aba.
  useEmpresaTabSync();
  // Cascata de entrada dos Card. O CSS da `.animate-squash` ja usa `backwards`
  // justamente para suportar `animation-delay` (src/index.css:652-667); sem este
  // hook o delay nunca era escrito e todos os cards entravam juntos.
  useStaggerCards(60);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/redefinir-senha" element={<RedefinirSenhaPage />} />
      <Route
        path="/ponto/kiosk"
        element={
          <ProtectedRoute>
            <LazyPage Component={PontoKioskPage} />
          </ProtectedRoute>
        }
      />
      <Route path="/assinar-contrato/:token" element={<LazyPage Component={AssinarContratoPage} />} />
      <Route path="/verificar-contrato" element={<LazyPage Component={VerificarContratoPage} />} />
      <Route path="/verificar-contrato/:hash" element={<LazyPage Component={VerificarContratoPage} />} />
      <Route path="/ciencia-medida/:token" element={<LazyPage Component={CienciaMedidaPage} />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="dashboard-executivo" element={<LazyPage Component={DashboardExecutivoPage} />} />
        <Route path="indicadores-pessoal" element={<LazyPage Component={IndicadoresPessoalPage} />} />

        {/* Colaboradores */}
        {/* Etapa 053: a area de pessoal exige papel. Sem esta guarda qualquer
            usuario autenticado abria a lista de colegas pela URL. */}
        <Route
          path="colaboradores"
          element={
            <PermissionRoute permission="colaboradores.read">
              <LazyPage Component={ColaboradoresPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="colaboradores/novo"
          element={
            <PermissionRoute permission="colaboradores.create">
              <LazyPage Component={ColaboradorFormPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="colaboradores/editar/:id"
          element={
            <PermissionRoute permission="colaboradores.update">
              <LazyPage Component={ColaboradorFormPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="colaboradores/:id"
          element={
            <PermissionRoute permission="colaboradores.read">
              <LazyPage Component={ColaboradorDetalhesPage} />
            </PermissionRoute>
          }
        />

        {/* Operacional */}
        <Route path="admissoes" element={<LazyPage Component={AdmissoesPage} />} />
        <Route path="afastamentos" element={<LazyPage Component={AfastamentosPage} />} />
        <Route path="desligamentos" element={<LazyPage Component={DesligamentosPage} />} />
        <Route path="ferias" element={<LazyPage Component={FeriasPage} />} />
        <Route path="ferias/programacao" element={<LazyPage Component={FeriasProgramacaoPage} />} />
        <Route path="ponto" element={<LazyPage Component={PontoPage} />} />
        <Route path="faltas" element={<LazyPage Component={FaltasPage} />} />
        <Route path="beneficios" element={<LazyPage Component={BeneficiosPage} />} />
        <Route path="beneficios/novo" element={<LazyPage Component={BeneficioFormPage} />} />
        <Route path="beneficios/:id/editar" element={<LazyPage Component={BeneficioFormPage} />} />

        {/* Folha e Financeiro — protegidas pela matriz, não só pelo papel `admin`:
            a matriz concede `folha.read` a admin/gestor/rh/user, então o
            `AdminRoute` esconderia a folha de quem tem a permissão. `folha.create`
            (cálculo grava folha) é exclusiva do admin. */}
        <Route
          path="folha"
          element={
            <PermissionRoute permission="folha.read">
              <LazyPage Component={FolhaPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="folha/calcular"
          element={
            <PermissionRoute permission="folha.create">
              <LazyPage Component={FolhaPagamentoPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="folha/compliance"
          element={
            <PermissionRoute permission="folha.create">
              <LazyPage Component={FolhaCompliancePage} />
            </PermissionRoute>
          }
        />
        <Route path="rubricas" element={<LazyPage Component={RubricasPage} />} />
        <Route path="provisoes" element={<LazyPage Component={ProvisoesPage} />} />
        <Route path="passivo-trabalhista" element={<LazyPage Component={PassivoTrabalhistaPage} />} />
        <Route path="financeiro-bancario" element={<LazyPage Component={FinanceiroBancarioPage} />} />
        <Route path="contabilidade" element={<LazyPage Component={ContabilidadePage} />} />
        <Route path="contabilidade/canal" element={<LazyPage Component={CanalContabilidadePage} />} />

        {/* Estrutura */}
        <Route path="empresas" element={<LazyPage Component={EmpresasPage} />} />
        <Route path="empresas/novo" element={<LazyPage Component={EmpresaFormPage} />} />
        <Route path="empresas/editar/:id" element={<LazyPage Component={EmpresaFormPage} />} />
        <Route path="cargos" element={<LazyPage Component={CargosPage} />} />
        <Route path="cargos-salarios" element={<LazyPage Component={PlanoCargosSalariosPage} />} />

        <Route path="departamentos" element={<LazyPage Component={DepartamentosPage} />} />
        <Route path="lotacoes" element={<LazyPage Component={LotacoesPage} />} />
        <Route path="locais-trabalho" element={<LazyPage Component={LocaisTrabalhoPage} />} />
        <Route path="centros-custo" element={<LazyPage Component={CentrosCustoPage} />} />
        <Route path="times" element={<LazyPage Component={TimesPage} />} />
        <Route path="promo-brindes" element={<LazyPage Component={PromoBrindesPage} />} />
        <Route path="promo-brindes/vinculos" element={<LazyPage Component={VinculosPromoPage} />} />
        <Route path="organograma" element={<LazyPage Component={OrganogramaPage} />} />

        {/* Gestão e Performance */}
        <Route path="avaliacao" element={<LazyPage Component={AvaliacaoPage} />} />
        {import.meta.env.DEV && NineBoxPreviewPage && (
          <Route path="avaliacao/ninebox-preview" element={<LazyPage Component={NineBoxPreviewPage} />} />
        )}
        <Route path="treinamentos" element={<LazyPage Component={TreinamentosPage} />} />
        <Route path="recrutamento" element={<LazyPage Component={RecrutamentoPage} />} />
        <Route path="onboarding" element={<LazyPage Component={OnboardingPage} />} />
        <Route path="pesquisas-clima" element={<LazyPage Component={PesquisasClimaPage} />} />

        {/* Documentos e Compliance */}
        <Route path="documentos" element={<LazyPage Component={DocumentosPage} />} />
        <Route path="gerador-documentos" element={<LazyPage Component={GeradorDocumentosPage} />} />
        <Route path="assinaturas" element={<LazyPage Component={AssinaturasPage} />} />
        <Route path="esocial" element={<LazyPage Component={ESocialPage} />} />
        <Route path="obrigacoes-fiscais" element={<LazyPage Component={ObrigacoesFiscaisPage} />} />
        <Route path="sst" element={<LazyPage Component={SSTPage} />} />
        <Route path="epis" element={<LazyPage Component={EPIsPage} />} />
        {/*
          Primeira rota por PERMISSAO, nao por papel: a matriz
          `public.permissions` concede `auditoria.read` a admin, gestor e rh,
          e o `AdminRoute` bloquearia gestor e rh. Enquanto a matriz estiver
          vazia o comportamento e IDENTICO ao de antes — admin entra pelo
          atalho de admin e os demais veem "Acesso Restrito" (fail-closed).
        */}
        <Route
          path="auditoria"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={AuditoriaPage} />
            </PermissionRoute>
          }
        />
        <Route path="canal-etica" element={<LazyPage Component={CanalEticaPage} />} />
        <Route
          path="lgpd"
          element={
            <AdminRoute>
              <LazyPage Component={LGPDPage} />
            </AdminRoute>
          }
        />
        {/*
          Governanca de Dados (catalogo LGPD + politica de auditoria) NAO usa
          AdminRoute de proposito: o papel que a tela serve e `dpo`, que nao
          existe no enum `app_role` do AdminRoute/useAuth — um DPO que nao
          fosse admin levaria "Acesso Restrito" e a tela ficaria sem dono.
          A tela ja falha fechado por conta propria (abre em modo leitura e
          so libera escrita com papel dpo/admin, via useDataCatalog/
          useAuditConfig) e a RLS de dp_data_catalog/dp_audit_config decide
          no banco. Se um dia a matriz public.permissions ganhar
          `governanca_dados.read`, troque por PermissionRoute.
        */}
        <Route path="governanca-dados" element={<LazyPage Component={GovernancaDadosPage} />} />
        <Route
          path="seguranca"
          element={
            <AdminRoute>
              <LazyPage Component={SegurancaPage} />
            </AdminRoute>
          }
        />

        {/* Utilitários */}
        <Route path="assistente-ia" element={<LazyPage Component={AssistenteIAPage} />} />
        <Route path="calculadora-rescisao" element={<LazyPage Component={CalculadoraRescisaoPage} />} />
        <Route path="importacao" element={<LazyPage Component={ImportacaoPage} />} />
        <Route
          path="backup"
          element={
            <AdminRoute>
              <LazyPage Component={BackupPage} />
            </AdminRoute>
          }
        />
        <Route path="notificacoes" element={<LazyPage Component={NotificacoesPage} />} />
        <Route
          path="usuarios"
          element={
            <AdminRoute>
              <LazyPage Component={UsuariosPage} />
            </AdminRoute>
          }
        />
        <Route path="perfil" element={<LazyPage Component={PerfilPage} />} />
        <Route
          path="configuracoes"
          element={
            <AdminRoute>
              <LazyPage Component={ConfiguracoesPage} />
            </AdminRoute>
          }
        />

        {/* Admin */}
        <Route
          path="admin/telemetria"
          element={
            <AdminRoute>
              <LazyPage Component={AdminTelemetriaPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/idempotencia"
          element={
            <AdminRoute>
              <LazyPage Component={AdminIdempotenciaPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/operacao"
          element={
            <AdminRoute>
              <LazyPage Component={AdminOperacaoPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/security"
          element={
            <AdminRoute>
              <LazyPage Component={AdminSecurityPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/ponto/divergencias"
          element={
            <AdminRoute>
              <LazyPage Component={AdminPontoDivergenciasPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/sst/clinicas"
          element={
            <AdminRoute>
              <LazyPage Component={AdminClinicasPartnersPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/sst/agendamentos"
          element={
            <AdminRoute>
              <LazyPage Component={AdminAgendamentoExamesPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/sst/aso"
          element={
            <AdminRoute>
              <LazyPage Component={AdminAsoWorkflowPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/sst/epis"
          element={
            <AdminRoute>
              <LazyPage Component={AdminEpisFichasPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/sst/extintores"
          element={
            <AdminRoute>
              <LazyPage Component={AdminExtintoresPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/sst/dashboard"
          element={
            <AdminRoute>
              <LazyPage Component={AdminSstDashboardPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/sst/cat"
          element={
            <AdminRoute>
              <LazyPage Component={AdminCatPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/sst/regimento"
          element={
            <AdminRoute>
              <LazyPage Component={AdminRegimentoInternoPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/diagnostico-migracao"
          element={
            <AdminRoute>
              <LazyPage Component={AdminDiagnosticoMigracaoPage} />
            </AdminRoute>
          }
        />
        <Route
          path="admin/ambientes-dr"
          element={
            <AdminRoute>
              <LazyPage Component={AmbientesDrPage} />
            </AdminRoute>
          }
        />
        {/* Papeis de acesso (dp_user_roles) + painel do gateway MCP (dp_mcp_config_safe).
            AdminRoute: conceder/revogar papel e ler a configuracao do gateway sao
            acoes de administrador; a propria pagina tambem falha fechada quando
            `dp_user_roles` nao traz papel `admin` para o usuario. */}
        <Route
          path="administracao-papeis"
          element={
            <AdminRoute>
              <LazyPage Component={AdministracaoPapeisPage} />
            </AdminRoute>
          }
        />
        {/* Manutencao e observabilidade: objetos que so a chave de servico
            alcanca. Tela de leitura pura -- nenhum formulario, nenhum botao de
            excluir -- atras do mesmo AdminRoute de /admin/operacao. */}
        <Route
          path="admin/manutencao"
          element={
            <AdminRoute>
              <LazyPage Component={AdminManutencaoObservabilidadePage} />
            </AdminRoute>
          }
        />

        {/* Outras páginas legadas ou em migração.
            Todas as rotas deste bloco estavam SEM guarda nenhuma: qualquer
            usuário autenticado (inclusive o colaborador comum) abria por URL
            horas extras, despesas, holerites, relatórios e pensões. Ficam sob
            `auditoria.read`, que no banco é admin/gestor/RH — o mesmo nível já
            aplicado a rubricas, contabilidade e empresas. */}
        <Route
          path="horas-extras"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={HorasExtrasPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="feriados"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={FeriadosPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="jornadas"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={JornadasPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="turnos"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={TurnosPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="escalas"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={EscalasPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="comunicacao-interna"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={ComunicacaoInternaPage} />
            </PermissionRoute>
          }
        />
        {import.meta.env.DEV && <Route path="design-system" element={<LazyPage Component={DesignSystemPage} />} />}
        <Route
          path="despesas"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={DespesasPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="controle-acesso"
          element={
            <AdminRoute>
              <LazyPage Component={ControleAcessoPage} />
            </AdminRoute>
          }
        />
        <Route
          path="medidas-disciplinares"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={MedidasDisciplinaresPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="medidas-disciplinares/analytics"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={MedidasAnalyticsPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="movimentacoes"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={MovimentacoesPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="sindicatos"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={SindicatosPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="planos-saude"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={PlanosSaudePage} />
            </PermissionRoute>
          }
        />
        <Route
          path="convenios"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={ConveniosPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="seguros-vida"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={SegurosVidaPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="pensoes"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={PensoesPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="vales"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={ValesPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="descontos"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={DescontosPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="exames"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={ExamesPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="holerites"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={HoleritesPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="portal"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={PortalPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="workflows"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={WorkflowsPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="integracoes"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={IntegracoesPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="banco-horas"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={BancoHorasPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="relatorios"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={RelatoriosPage} />
            </PermissionRoute>
          }
        />

        <Route
          path="premiacoes"
          element={
            <PermissionRoute permission="auditoria.read">
              <LazyPage Component={PremiacoesPage} />
            </PermissionRoute>
          }
        />
        <Route
          path="configuracoes/contratos-templates"
          element={
            <AdminRoute>
              <LazyPage Component={ContratoTemplatesPage} />
            </AdminRoute>
          }
        />
        <Route
          path="contratos-gerados"
          element={
            <AdminRoute>
              <LazyPage Component={ContratosGeradosPage} />
            </AdminRoute>
          }
        />
        <Route path="*" element={<LazyPage Component={NotFoundPage} />} />
      </Route>

      {/* Public route */}
      <Route
        path="/contratacao"
        element={
          <Suspense fallback={<PageLoader />}>
            <ContratacaoPage />
          </Suspense>
        }
      />
    </Routes>
  );
}
