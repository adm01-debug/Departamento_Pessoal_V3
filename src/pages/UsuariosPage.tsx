import { useState } from 'react';
import { PageTitle } from '@/components/PageTitle';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyList } from '@/components/ui/empty-state';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresa } from '@/contexts/EmpresaContext';
import { UserCog, UserPlus, UserX } from 'lucide-react';
import { motion } from 'framer-motion';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { edgeFunctionsService, type PerfilConvidavel } from '@/services/edgeFunctionsService';
import { BloqueiosLoginCard } from '@/components/usuarios/BloqueiosLoginCard';

const PERFIS_CONVITE: { value: PerfilConvidavel; label: string }[] = [
  { value: 'gestor', label: 'Gestor' },
  { value: 'rh', label: 'RH' },
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'coordenador', label: 'Coordenador' },
  { value: 'admin', label: 'Administrador' },
];

export default function UsuariosPage() {
  // Os vínculos usuário→empresa mudam com a empresa ativa, então o id entra
  // na chave: sem ele a troca de tenant mostrava os vínculos anteriores.
  const { empresaAtualId } = useEmpresa();
  // RLS de profiles só retorna a própria linha — a listagem admin sai por
  // RPC SECURITY DEFINER estreita (verifica is_admin dentro do banco).
  // E069: a RPC devolve todos os profiles; só os vinculados à empresa atual
  // entram na lista (user_empresas tem policy de leitura para admin da empresa).
  const {
    data: profiles,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['usuarios-profiles', empresaAtualId],
    queryFn: async () => {
      const [{ data, error }, vinculos] = await Promise.all([
        supabase.rpc('admin_list_profiles'),
        empresaAtualId
          ? supabase.from('user_empresas').select('user_id').eq('empresa_id', empresaAtualId)
          : Promise.resolve({ data: [] as { user_id: string }[], error: null }),
      ]);
      if (error) throw error;
      if (vinculos.error) throw vinculos.error;
      const ids = new Set((vinculos.data ?? []).map((v) => v.user_id));
      return (data || []).filter((p) => ids.has(p.user_id));
    },
  });

  const qc = useQueryClient();
  const [convidarAberto, setConvidarAberto] = useState(false);
  const [email, setEmail] = useState('');
  const [perfil, setPerfil] = useState<PerfilConvidavel>('gestor');
  const [desativando, setDesativando] = useState<{ id: string; nome: string } | null>(null);

  const convidar = useMutation({
    mutationFn: () =>
      edgeFunctionsService.convidarUsuario({
        email: email.trim(),
        empresaId: empresaAtualId!,
        role: perfil,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['usuarios-profiles'] });
      toast.success('Convite enviado');
      setConvidarAberto(false);
      setEmail('');
      setPerfil('gestor');
    },
    onError: (err: unknown) => toast.error(safeErrorMessage(err, 'Não foi possível enviar o convite.')),
  });

  const desativar = useMutation({
    mutationFn: (userId: string) => edgeFunctionsService.desativarUsuario({ userId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['usuarios-profiles'] });
      toast.success('Acesso desativado');
      setDesativando(null);
    },
    onError: (err: unknown) => toast.error(safeErrorMessage(err, 'Não foi possível desativar o acesso.')),
  });

  return (
    <>
      <PageTitle title="Usuários" description="Gestão de usuários do sistema" />
      <PageLayout
        title="Usuários"
        description="Gestão de usuários do sistema"
        icon={<UserCog className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-primary-glow"
        actions={
          <Button onClick={() => setConvidarAberto(true)} disabled={!empresaAtualId} className="gap-2 rounded-xl">
            <UserPlus className="h-4 w-4" />
            Convidar usuário
          </Button>
        }
      >
        {isLoading ? (
          <div className="flex justify-center p-8">
            <Spinner size="lg" />
          </div>
        ) : isError ? (
          <EstadoErroConsulta
            data-testid="usuarios-erro"
            titulo="Não foi possível carregar os usuários"
            descricao="A listagem de usuários não chegou. Isto não quer dizer que a empresa não tenha usuários."
            onTentarNovamente={() => void refetch()}
          />
        ) : !profiles?.length ? (
          <EmptyList entityName="usuário" />
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="rounded-2xl border border-border overflow-hidden shadow-elevated"
          >
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="font-display font-semibold">Nome</TableHead>
                  <TableHead className="font-display font-semibold">Telefone</TableHead>
                  <TableHead className="font-display font-semibold">Papel</TableHead>
                  <TableHead className="font-display font-semibold text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profiles.map((u) => (
                  <TableRow key={u.id} className="hover:bg-accent/30 transition-colors">
                    <TableCell className="font-body font-medium">{u.nome || 'Sem nome'}</TableCell>
                    <TableCell className="font-body">{u.telefone || '-'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-primary/10 text-primary">
                        {u.role_display || 'Usuário'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1.5 rounded-lg text-destructive hover:bg-destructive/5 hover:text-destructive"
                        onClick={() => setDesativando({ id: u.id, nome: u.nome || u.id })}
                        disabled={desativar.isPending}
                        aria-label={`Desativar acesso de ${u.nome || u.id}`}
                      >
                        <UserX className="h-4 w-4" />
                        Desativar acesso
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </motion.div>
        )}

        <div className="mt-6">
          <BloqueiosLoginCard />
        </div>

        <Dialog open={convidarAberto} onOpenChange={setConvidarAberto}>
          <DialogContent className="rounded-2xl">
            <DialogHeader>
              <DialogTitle>Convidar usuário</DialogTitle>
              <DialogDescription>
                A pessoa recebe um e-mail para criar a senha e já entra vinculada a esta empresa com o perfil escolhido.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="convite-email">E-mail</Label>
                <Input
                  id="convite-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pessoa@empresa.com.br"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="convite-perfil">Perfil inicial</Label>
                <Select value={perfil} onValueChange={(v) => setPerfil(v as PerfilConvidavel)}>
                  <SelectTrigger id="convite-perfil" aria-label="Perfil inicial">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PERFIS_CONVITE.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConvidarAberto(false)} disabled={convidar.isPending}>
                Cancelar
              </Button>
              <Button
                onClick={() => convidar.mutate()}
                disabled={convidar.isPending || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) || !empresaAtualId}
              >
                {convidar.isPending ? 'Enviando…' : 'Enviar convite'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          abertoExterno={!!desativando}
          onAbertoExternoChange={(aberto) => {
            if (!aberto) setDesativando(null);
          }}
          titulo="Desativar acesso?"
          descricao={
            desativando
              ? `${desativando.nome} não conseguirá mais entrar no sistema e perde os perfis de acesso. O histórico de assinaturas e de ponto é preservado — nada é apagado.`
              : ''
          }
          textoConfirmar="Desativar acesso"
          onConfirm={() => {
            if (desativando) desativar.mutate(desativando.id);
          }}
          pendente={desativar.isPending}
        />
      </PageLayout>
    </>
  );
}
