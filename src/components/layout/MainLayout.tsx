// src/components/layout/MainLayout.tsx
import { useState, useEffect, type ReactNode, memo, useMemo, useCallback, lazy, Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
// Item outros-0451: importar de './index' criava ciclo (index reexporta
// MainLayout). Aponta direto para o modulo da Sidebar.
import { AppSidebar as Sidebar } from './AppSidebar';
import { Header } from './Header';
import { MobileBottomNav } from './MobileBottomNav';
import { PageTransition } from './PageTransition';
import { CommandPalette } from '@/components/ui/command-palette';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { GuidedTour } from '@/components/onboarding/GuidedTour';
import { useAuth } from '@/contexts/AuthContext';
import { useBackGesture } from '@/hooks/useBackGesture';

// O CommandPalette é a única coisa do shell que puxa `react-day-picker` e o
// `date-fns` inteiro (98 + 79 módulos). Montado sempre, ele levava esses
// módulos para o chunk do layout: 1182 KB no CI (limite 908), medido 29/12.
// Ele só aparece quando aberto, então carrega sob demanda.
const CommandPaletteLazy = lazy(() =>
  import('@/components/ui/command-palette').then((m) => ({ default: m.CommandPalette }))
);

interface MainLayoutProps {
  children?: ReactNode;
}

const MemoizedSidebar = memo(Sidebar);
const MemoizedHeader = memo(Header);

export function MainLayout({ children }: MainLayoutProps) {
  const [menuRecolhido, setMenuRecolhido] = useState(() => {
    try {
      return localStorage.getItem('dp-menu-recolhido') === '1';
    } catch {
      return false;
    }
  });

  const alternarMenu = useCallback(() => {
    setMenuRecolhido((prev) => {
      const proximo = !prev;
      try {
        localStorage.setItem('dp-menu-recolhido', proximo ? '1' : '0');
      } catch {
        // navegador bloqueou a gravação: a escolha vale só nesta sessão
      }
      return proximo;
    });
  }, []);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  // E127: trocar de tela fecha a gaveta do menu no celular. Guardar a tela em que
  // a gaveta foi aberta evita fechar por efeito (o render já nasce fechado).
  const [telaDaGaveta, setTelaDaGaveta] = useState(pathname);
  const gavetaAberta = mobileSidebarOpen && telaDaGaveta === pathname;
  const alternarGaveta = useCallback(
    (aberta: boolean) => {
      setMobileSidebarOpen(aberta);
      if (aberta) setTelaDaGaveta(pathname);
    },
    [pathname]
  );

  // E127: celular deitado (>= 768px) esconde o menu; fechar para não sobrar fundo escuro
  useEffect(() => {
    const consulta = window.matchMedia('(min-width: 768px)');
    const aoMudar = (evento: MediaQueryListEvent) => {
      if (evento.matches) setMobileSidebarOpen(false);
    };
    consulta.addEventListener('change', aoMudar);
    return () => consulta.removeEventListener('change', aoMudar);
  }, []);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const { user } = useAuth();

  // Ativa o gesto de swipe para voltar em mobile
  useBackGesture();

  // Hooks devem ser chamados no topo do componente (não dentro do JSX).
  const headerUser = useMemo(
    () => ({ name: user?.name || user?.email || 'Usuário', email: user?.email || '' }),
    [user?.name, user?.email]
  );

  // Nota: o guardião de sessão (isReady) está no ProtectedRoute; não duplicar aqui
  // para evitar unmount/remount do layout quando a sessão revalida.
  // Canal Realtime 'system-health' removido — era código morto (callback vazio)
  // e causava acúmulo de WebSockets em Strict Mode/HMR.

  return (
    <div className="flex h-screen bg-background">
      {/* Command Palette (global) */}
      {commandPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPaletteLazy open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen} />
        </Suspense>
      )}

      {/* Guided Tour (first visit) */}
      <GuidedTour />

      <div className={cn('hidden md:block transition-[width] duration-base ease-out', menuRecolhido ? 'w-16' : 'w-64')}>
        <MemoizedSidebar
          onSearchOpen={() => setCommandPaletteOpen(true)}
          collapsed={menuRecolhido}
          onToggleCollapsed={alternarMenu}
        />
      </div>

      <Sheet open={gavetaAberta} onOpenChange={alternarGaveta}>
        <SheetContent
          side="left"
          ocultarFechar
          aria-describedby={undefined}
          className="z-modal w-64 max-w-none border-r-0 bg-transparent p-0 shadow-none md:hidden"
        >
          <SheetTitle className="sr-only">Menu principal</SheetTitle>
          <MemoizedSidebar
            onSearchOpen={() => {
              alternarGaveta(false);
              setCommandPaletteOpen(true);
            }}
          />
        </SheetContent>
      </Sheet>
      <div className="flex-1 flex flex-col min-w-0">
        <MemoizedHeader onMenuClick={() => alternarGaveta(true)} user={headerUser} />
        <main role="main" className="flex-1 overflow-auto p-page pb-20 lg:pb-page">
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-4 focus:bg-primary focus:text-primary-foreground"
          >
            Pular para conteúdo
          </a>
          <div id="main-content" className="flex flex-col min-h-full">
            <PageTransition>{children}</PageTransition>
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav />
    </div>
  );
}
