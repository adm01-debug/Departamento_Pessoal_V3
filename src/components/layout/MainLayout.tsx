// src/components/layout/MainLayout.tsx
import { useState, type ReactNode, memo, useMemo, useCallback } from 'react';
import { cn } from '@/lib/utils';
// Item outros-0451: importar de './index' criava ciclo (index reexporta
// MainLayout). Aponta direto para o modulo da Sidebar.
import { AppSidebar as Sidebar } from './AppSidebar';
import { Header } from './Header';
import { MobileBottomNav } from './MobileBottomNav';
import { PageTransition } from './PageTransition';
import { CommandPalette } from '@/components/ui/command-palette';
import { GuidedTour } from '@/components/onboarding/GuidedTour';
import { useAuth } from '@/contexts/AuthContext';
import { useBackGesture } from '@/hooks/useBackGesture';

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
      <CommandPalette open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen} />

      {/* Guided Tour (first visit) */}
      <GuidedTour />

      <div className={cn('hidden md:block transition-[width] duration-base ease-out', menuRecolhido ? 'w-16' : 'w-64')}>
        <MemoizedSidebar
          onSearchOpen={() => setCommandPaletteOpen(true)}
          collapsed={menuRecolhido}
          onToggleCollapsed={alternarMenu}
        />
      </div>

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-modal md:hidden" onClick={() => setMobileSidebarOpen(false)}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" />
          <div className="absolute left-0 top-0 h-full w-64" onClick={(e) => e.stopPropagation()}>
            <MemoizedSidebar
              onSearchOpen={() => {
                setMobileSidebarOpen(false);
                setCommandPaletteOpen(true);
              }}
            />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <MemoizedHeader onMenuClick={() => setMobileSidebarOpen(true)} user={headerUser} />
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
