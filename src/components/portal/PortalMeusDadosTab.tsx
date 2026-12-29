import type { Tables, TablesInsert } from '@/integrations/supabase/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { UserCircle, Edit, Shield, Eye, BellRing, Smartphone, Mail } from 'lucide-react';
import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { validateTablePayload } from '@/schemas/validate';
import { usePreferenciasNotificacao } from '@/hooks/usePreferenciasNotificacao';

interface PortalMeusDadosTabProps {
  nome: string;
  email: string;
  profile: Tables<'profiles'> | null;
  userId: string;
  navigate: (path: string) => void;
}

export function PortalMeusDadosTab({ nome, email, profile, userId, navigate }: PortalMeusDadosTabProps) {
  const idPrefEmail = useId();
  const idPrefPush = useId();
  const idPrefFerias = useId();
  const idPrefHolerite = useId();
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ telefone: '', endereco: '' });
  const queryClient = useQueryClient();

  const {
    preferencias,
    salvar: salvarPreferencias,
    salvando: salvandoPreferencias,
  } = usePreferenciasNotificacao(userId);

  const salvarDados = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('profiles')
        .update(
          validateTablePayload(
            'profiles',
            {
              telefone: editForm.telefone || undefined,
            },
            'PortalMeusDadosTab:profiles'
          )
        )
        .eq('user_id', userId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portal-completo'] });
      setEditOpen(false);
      toast.success('Dados atualizados com sucesso!');
    },
    onError: () => toast.error('Erro ao atualizar dados'),
  });

  const campos = [
    { label: 'Nome', value: nome },
    { label: 'Email', value: email || '—' },
    { label: 'Cargo', value: profile?.cargo || '—' },
    { label: 'Departamento', value: profile?.departamento || '—' },
    { label: 'Telefone', value: profile?.telefone || '—' },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card className="border rounded-2xl">
        <CardHeader>
          <CardTitle className="text-heading font-display flex items-center gap-2">
            <UserCircle className="h-4 w-4 text-primary" />
            Dados Pessoais
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {campos.map((item) => (
            <div
              key={item.label}
              className="flex justify-between items-center py-2 border-b border-border last:border-0"
            >
              <span className="text-sm text-muted-foreground font-body">{item.label}</span>
              <span className="text-sm font-body font-medium">{item.value}</span>
            </div>
          ))}
          <Dialog open={editOpen} onOpenChange={setEditOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="w-full rounded-xl mt-2">
                <Edit className="h-4 w-4 mr-2" />
                Solicitar Alteração de Dados
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Atualizar Dados Pessoais</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="portal-dados-telefone">Telefone</Label>
                  <Input
                    id="portal-dados-telefone"
                    value={editForm.telefone}
                    onChange={(e) => setEditForm((p) => ({ ...p, telefone: e.target.value }))}
                    placeholder="(11) 99999-9999"
                  />
                </div>
                <div>
                  <Label htmlFor="portal-dados-endereco-atualizado">Endereço Atualizado</Label>
                  <Textarea
                    id="portal-dados-endereco-atualizado"
                    value={editForm.endereco}
                    onChange={(e) => setEditForm((p) => ({ ...p, endereco: e.target.value }))}
                    placeholder="Rua, número, bairro, cidade"
                  />
                </div>
                <Button className="w-full" onClick={() => salvarDados.mutate()} disabled={salvarDados.isPending}>
                  {salvarDados.isPending ? 'Salvando...' : 'Salvar Alterações'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>

      <Card className="border rounded-2xl">
        <CardHeader>
          <CardTitle className="text-heading font-display flex items-center gap-2">
            <Shield className="h-4 w-4 text-info" />
            Segurança & Privacidade
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Button variant="outline" className="w-full justify-start rounded-xl" onClick={() => navigate('/perfil')}>
            <Shield className="h-4 w-4 mr-2" />
            Alterar Senha
          </Button>
          <Button variant="outline" className="w-full justify-start rounded-xl" onClick={() => navigate('/lgpd')}>
            <Eye className="h-4 w-4 mr-2" />
            Meus Dados LGPD
          </Button>
        </CardContent>
      </Card>

      <Card className="border rounded-2xl">
        <CardHeader>
          <CardTitle className="text-heading font-display flex items-center gap-2">
            <BellRing className="h-4 w-4 text-warning" />
            Preferências de Notificação
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium" id={idPrefEmail}>
                  Alertas por E-mail
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Receba notificações importantes na sua caixa de entrada
                </p>
              </div>
            </div>
            <Switch
              checked={!!preferencias.email_alertas}
              onCheckedChange={(v) => salvarPreferencias({ email_alertas: v })}
              aria-labelledby={idPrefEmail}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium" id={idPrefPush}>
                  Notificações Push
                </p>
                <p className="text-[10px] text-muted-foreground">Receba alertas em tempo real no navegador/celular</p>
              </div>
            </div>
            <Switch
              checked={!!preferencias.push_alertas}
              onCheckedChange={(v) => salvarPreferencias({ push_alertas: v })}
              aria-labelledby={idPrefPush}
            />
          </div>

          <Separator className="bg-border/20" />

          <div className="space-y-3">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Tópicos de Interesse</p>
            <div className="flex items-center justify-between">
              <span className="text-xs font-body" id={idPrefFerias}>
                Vencimento de Férias
              </span>
              <Switch
                checked={!!preferencias.alertar_ferias}
                onCheckedChange={(v) => salvarPreferencias({ alertar_ferias: v })}
                aria-labelledby={idPrefFerias}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-body" id={idPrefHolerite}>
                Novos Holerites
              </span>
              <Switch
                checked={!!preferencias.alertar_holerite}
                onCheckedChange={(v) => salvarPreferencias({ alertar_holerite: v })}
                aria-labelledby={idPrefHolerite}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
