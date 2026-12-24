import { useCallback, useState } from 'react';
import { Building2, Edit, Users, Ban, ArchiveRestore, Archive } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTodasEmpresas } from '@/hooks/useTodasEmpresas';
import { useAuth } from '@/contexts/AuthContext';
import { EntityGridPageContainer } from '@/components/layout/EntityGridPageContainer';
import type { Empresa } from '@/types/entities';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

export default function EmpresasPage() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const {
    empresas,
    total,
    isLoading,
    isFetching,
    error,
    page,
    setPage,
    pageSize,
    search,
    setSearch,
    refetch,
    isRefreshing,
    encerrarEmpresa,
    reativarEmpresa,
    isEncerrando,
  } = useTodasEmpresas();

  // QA-154: encerrar pede o motivo e confirma; reativar desfaz o carimbo.
  const [empresaAEncerrar, setEmpresaAEncerrar] = useState<Empresa | null>(null);
  const [motivo, setMotivo] = useState('');

  const handleConfirmarEncerramento = useCallback(async () => {
    if (!empresaAEncerrar) return;
    try {
      await encerrarEmpresa.mutateAsync({ id: empresaAEncerrar.id, motivo });
      setEmpresaAEncerrar(null);
      setMotivo('');
    } catch {
      // o erro já é exibido pelo onError da mutação; o diálogo fica aberto
      // para o administrador corrigir o motivo e tentar de novo.
    }
  }, [empresaAEncerrar, encerrarEmpresa, motivo]);

  const handleSearchChange = useCallback(
    (val: string) => {
      setSearch(val);
      setPage(1);
    },
    [setSearch, setPage]
  );

  const handlePageChange = useCallback(
    (p: number) => {
      setPage(p);
    },
    [setPage]
  );

  return (
    <>
      <EntityGridPageContainer<Empresa>
        pageTitle="Empresas"
        pageDescription="Gestão de empresas"
        title="Empresas"
        description="Gestão de unidades de negócio e grupos econômicos"
        icon={<Building2 className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary/80 to-primary"
        entityName="empresa"
        searchPlaceholder="Buscar por razão social, fantasia ou CNPJ..."
        items={empresas}
        total={total}
        isLoading={isLoading}
        isFetching={isFetching}
        error={error}
        page={page}
        pageSize={pageSize}
        search={search}
        onPageChange={handlePageChange}
        onSearchChange={handleSearchChange}
        onRefetch={refetch}
        isRefreshing={isRefreshing}
        onAdd={() => navigate('/empresas/novo')}
        addLabel="Nova Empresa"
        actions={<div className="flex gap-2">{/* Outras ações se necessário */}</div>}
        renderItem={(empresa, i) => (
          <motion.div
            key={empresa.id}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card className="group border border-border/30 hover:border-border/60 shadow-elevated hover:shadow-glow transition-all duration-300 rounded-2xl overflow-hidden bg-card">
              <div className="h-[2px] bg-gradient-to-r from-primary/80 to-primary opacity-60 group-hover:opacity-100 transition-opacity" />
              <CardHeader className="flex flex-row items-center gap-4">
                <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/80 to-primary shadow-lg group-hover:scale-110 transition-transform">
                  <Building2 className="h-5 w-5 text-primary-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-base font-display truncate">
                    {empresa.nome_fantasia || empresa.razao_social}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground font-body">{empresa.cnpj || 'CNPJ não informado'}</p>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  {/* QA 168: a inativa precisa ficar visualmente distinta — ela some dos
                    seletores, e sem o selo parece que a empresa foi apagada. */}
                  <div
                    className={cn(
                      'flex items-center gap-1.5 text-sm font-body',
                      empresa.ativa !== false ? 'text-muted-foreground' : 'text-destructive'
                    )}
                  >
                    {empresa.ativa !== false ? <Users className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                    <span>
                      Status:{' '}
                      {empresa.encerrada_em
                        ? `Encerrada em ${new Date(empresa.encerrada_em).toLocaleDateString('pt-BR')}`
                        : empresa.ativa !== false
                          ? 'Ativa'
                          : 'Inativa'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button>
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(`/empresas/editar/${empresa.id}`)}
                      className="rounded-xl hover:bg-primary/10 font-body"
                    >
                      <Edit className="h-4 w-4 mr-1" />
                      Editar
                    </Button>
                    {isAdmin &&
                      (empresa.encerrada_em ? (
                        <Button>
                          variant="ghost"
                          size="sm"
                          disabled={isEncerrando}
                          onClick={() => reativarEmpresa.mutate(empresa.id)}
                          className="rounded-xl hover:bg-primary/10 font-body"
                          title="Reativar empresa encerrada"
                        >
                          <ArchiveRestore className="h-4 w-4 mr-1" />
                          Reativar
                        </Button>
                      ) : (
                        <Button>
                          variant="ghost"
                          size="sm"
                          disabled={isEncerrando}
                          onClick={() => {
                            setMotivo('');
                            setEmpresaAEncerrar(empresa);
                          }}
                          className="rounded-xl hover:bg-destructive/10 text-destructive font-body"
                          title="Encerrar a empresa (arquiva, não apaga)"
                        >
                          <Archive className="h-4 w-4 mr-1" />
                          Encerrar
                        </Button>
                      ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      />

      <Dialog
        open={!!empresaAEncerrar}
        onOpenChange={(aberto) => {
          if (!aberto) {
            setEmpresaAEncerrar(null);
            setMotivo('');
          }
        }}
      >
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>Encerrar empresa</DialogTitle>
            <DialogDescription>
              {empresaAEncerrar?.nome_fantasia || empresaAEncerrar?.razao_social} sai dos seletores e os acessos
              vinculados são revogados. <strong>A empresa não é apagada</strong> — histórico de folha, eSocial e
              documentos continuam guardados pelo prazo legal. Você pode reativá-la depois.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="motivo-encerramento">Motivo (opcional)</Label>
            <Textarea
              id="motivo-encerramento"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex.: encerramento das atividades da filial"
              maxLength={500}
            />
          </div>
          <DialogFooter>
            <Button>
              variant="outline"
              onClick={() => {
                setEmpresaAEncerrar(null);
                setMotivo('');
              }}
              className="rounded-xl"
            >
              Cancelar
            </Button>
            <Button>
              variant="destructive"
              onClick={handleConfirmarEncerramento}
              disabled={isEncerrando}
              className="rounded-xl"
            >
              {isEncerrando ? 'Encerrando…' : 'Encerrar empresa'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
