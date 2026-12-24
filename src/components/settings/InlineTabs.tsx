import { useId, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Bell, Plug, Plus, Save, Settings, Trash2, Webhook } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useTheme } from '@/providers/ThemeProvider';
import { safeErrorMessage } from '@/utils/safeError';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { FormField, FormSwitch } from '@/components/forms';
import { useEmpresas } from '@/hooks/useEmpresas';
import { PreferenciasNotificacao } from '@/components/settings/PreferenciasNotificacao';
import { useAuth } from '@/contexts/AuthContext';
import { validateTablePayload } from '@/schemas/validate';

type AuthUser = { name?: string } | null | undefined;

export function PreferenciasTab({ user }: { user: AuthUser }) {
  const { theme, setTheme } = useTheme();
  const qc = useQueryClient();
  // Edição do usuário sobre o nome atual (estado derivado: acompanha o user até ele digitar).
  const [draftNome, setDraftNome] = useState<string | null>(null);
  const nome = draftNome ?? user?.name ?? '';
  const modoEscuro =
    theme === 'dark' || (theme === 'system' && !!window.matchMedia?.('(prefers-color-scheme: dark)')?.matches);

  const salvar = useMutation({
    mutationFn: async () => {
      const name = nome.trim();
      if (!name) throw new Error('Informe o nome de exibição.');
      const { data, error } = await supabase.auth.updateUser({ data: { name } });
      if (error) throw error;
      // Mantém profiles.nome em sincronia, como a tela de Perfil faz (PerfilPage.handleSave).
      const userId = data.user?.id;
      if (userId) {
        const { error: perfilError } = await supabase
          .from('profiles')
          .update(validateTablePayload('profiles', { nome: name }, 'PreferenciasTab:profiles'))
          .eq('user_id', userId);
        if (perfilError) throw perfilError;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['meu-perfil'] });
      toast.success('Preferências salvas!');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao salvar preferências.')),
  });

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="border shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] bg-gradient-to-r from-primary to-primary-glow" />
      <Card className="border border-border/30 shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] " />
        <CardHeader>
          <CardTitle className="font-display">Preferências de Interface</CardTitle>
          <CardDescription className="font-body">Personalize sua experiência no sistema</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pt-2">
          <div className="space-y-4">
            <FormField
              id="preferencias-nome"
              label="Nome de Exibição"
              value={nome}
              onChange={(e) => setDraftNome(e.target.value)}
              placeholder="Usuário"
              className="max-w-md"
            />
            <div className="flex flex-col gap-4 p-4 rounded-2xl bg-muted/30 border border-border">
              <FormSwitch
                label="Modo Escuro"
                description="Alternar entre tema claro e escuro (aplicado na hora, neste navegador)"
                checked={modoEscuro}
                onCheckedChange={(v) => setTheme(v ? 'dark' : 'light')}
              />
            </div>
          </div>
          <Button
            className="rounded-xl bg-gradient-to-r from-primary to-primary-glow hover:opacity-90 shadow-lg font-body px-8  h-9"
            className="rounded-xl hover:opacity-90 shadow-lg font-body px-8 h-11"
            onClick={() => salvar.mutate()}
            disabled={salvar.isPending}
          >
            {salvar.isPending ? 'Salvando...' : 'Salvar Alterações'}
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function NotificacoesTab() {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="border shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] bg-gradient-to-r from-primary to-primary-glow" />
      <Card className="border border-border/30 shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] " />
        <CardHeader>
          <CardTitle className="font-display">Notificações</CardTitle>
          {/* Só os canais que o sistema entrega: prometer WhatsApp sem canal de
              envio é o mesmo defeito que a aba tinha antes, só mais bonito. */}
          <CardDescription>Escolha o que você quer receber por e-mail e push</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pt-2 font-body">
          <PreferenciasNotificacao />
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function FolhaConfigTab() {
  const qc = useQueryClient();
  const { empresaAtual } = useEmpresas();
  // Edições do usuário sobre o que veio do servidor (estado derivado — sem
  // setState em render nem em effect).
  const [draft, setDraft] = useState<Record<string, string>>({});

  // Parâmetros por empresa em parametros_sistema (empresa_id, nome, valor).
  const PARAM_KEYS = ['folha.dia_fechamento', 'folha.dia_pagamento', 'folha.calculo_automatico'] as const;

  const { data: params = [] } = useQuery({
    queryKey: ['parametros-folha', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('parametros_sistema')
        .select('nome, valor')
        .eq('empresa_id', empresaAtual!.id)
        .in('nome', [...PARAM_KEYS]);
      if (error) throw error;
      return (data || []) as { nome: string; valor: string | null }[];
    },
    enabled: !!empresaAtual?.id,
  });

  const server = Object.fromEntries(params.map((p) => [p.nome, p.valor ?? '']));
  const val = (k: string, def: string) => draft[k] ?? server[k] ?? def;
  const form = {
    dia_fechamento: val('folha.dia_fechamento', '25'),
    dia_pagamento: val('folha.dia_pagamento', '5'),
    calculo_automatico: val('folha.calculo_automatico', 'true') !== 'false',
  };

  const salvar = useMutation({
    mutationFn: async () => {
      if (!empresaAtual?.id) throw new Error('Nenhuma empresa selecionada');
      const rows = [
        { nome: 'folha.dia_fechamento', valor: form.dia_fechamento },
        { nome: 'folha.dia_pagamento', valor: form.dia_pagamento },
        { nome: 'folha.calculo_automatico', valor: String(form.calculo_automatico) },
      ].map((r) => ({ ...r, empresa_id: empresaAtual.id }));
      const { error } = await supabase
        .from('parametros_sistema')
        .upsert(validateTablePayload('parametros_sistema', rows, 'InlineTabs:parametros_sistema'), {
          onConflict: 'empresa_id,nome',
        });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['parametros-folha'] });
      toast.success('Parâmetros de folha salvos.');
    },
    onError: (error: Error) => toast.error(safeErrorMessage(error, 'Erro ao salvar configurações.')),
  });

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="border shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] bg-gradient-to-r from-primary-glow to-primary" />
      <Card className="border border-border/30 shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] " />
        <CardHeader>
          <CardTitle className="font-display">Parâmetros de Folha</CardTitle>
          <CardDescription>Defina os gatilhos para o processamento mensal</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pt-2">
          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              label="Dia de Fechamento"
              type="number"
              value={form.dia_fechamento}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setDraft((d) => ({ ...d, 'folha.dia_fechamento': e.target.value }))
              }
            />
            <FormField
              label="Dia de Pagamento"
              type="number"
              value={form.dia_pagamento}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setDraft((d) => ({ ...d, 'folha.dia_pagamento': e.target.value }))
              }
            />
          </div>
          <div className="p-4 rounded-2xl bg-muted/30 border border-border">
            <FormSwitch
              label="Cálculo Automático"
              description="Processar rubricas básicas no dia do fechamento"
              checked={form.calculo_automatico}
              onCheckedChange={(v: boolean) => setDraft((d) => ({ ...d, 'folha.calculo_automatico': String(v) }))}
            />
          </div>
          <Button
            onClick={() => salvar.mutate()}
            disabled={salvar.isPending || !empresaAtual?.id}
            className="rounded-xl bg-gradient-to-r from-primary-glow to-primary hover:opacity-90 shadow-lg font-body px-8  h-9"
            className="rounded-xl hover:opacity-90 shadow-lg font-body px-8 h-11"
          >
            {salvar.isPending ? <Spinner size="sm" className="mr-2" /> : null}
            Salvar Configurações
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function PontoConfigTab() {
  const qc = useQueryClient();
  const { empresaAtual } = useEmpresas();
  // RLS (20261112010000): só supervisor/coordenador da empresa alteram as regras.
  const { hasRole } = useAuth();
  const podeAlterar = hasRole('supervisor') || hasRole('coordenador');
  const [draft, setDraft] = useState<Record<string, string>>({});

  // Os switches de Tolerância/Geo/Facial/Offline agora persistem em
  // configuracoes_ponto (a mesma tabela que pontoService.getSettings lê
  // para geofence/raio). Antes os campos eram decorativos (achado #24).
  const { data: cfgRow } = useQuery({
    queryKey: ['configuracoes-ponto', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('configuracoes_ponto')
        .select('tolerancia_minutos, exige_geolocalizacao, exige_reconhecimento_facial, permite_ponto_offline')
        .eq('empresa_id', empresaAtual!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!empresaAtual?.id,
  });

  const cval = (k: string, def: string) => draft[k] ?? String((cfgRow as Record<string, unknown> | null)?.[k] ?? def);
  const cfg = {
    tolerancia_minutos: cval('tolerancia_minutos', '10'),
    exige_geolocalizacao: cval('exige_geolocalizacao', 'false') === 'true',
    exige_reconhecimento_facial: cval('exige_reconhecimento_facial', 'false') === 'true',
    permite_ponto_offline: cval('permite_ponto_offline', 'true') === 'true',
  };

  const salvarConfig = useMutation({
    mutationFn: async () => {
      if (!empresaAtual?.id) throw new Error('Nenhuma empresa selecionada');
      const { error } = await supabase.from('configuracoes_ponto').upsert(
        validateTablePayload(
          'configuracoes_ponto',
          {
            empresa_id: empresaAtual.id,
            tolerancia_minutos: Number(cfg.tolerancia_minutos) || 10,
            exige_geolocalizacao: cfg.exige_geolocalizacao,
            exige_reconhecimento_facial: cfg.exige_reconhecimento_facial,
            permite_ponto_offline: cfg.permite_ponto_offline,
          },
          'InlineTabs:configuracoes_ponto'
        ),
        { onConflict: 'empresa_id' }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['configuracoes-ponto'] });
      toast.success('Regras de ponto atualizadas.');
    },
    onError: (error: Error) => toast.error(safeErrorMessage(error, 'Erro ao salvar regras.')),
  });

  const definirExigirPin = useMutation({
    mutationFn: async (exigir: boolean) => {
      if (!empresaAtual?.id) throw new Error('Nenhuma empresa selecionada');
      const { error } = await supabase
        .from('empresas')
        .update(validateTablePayload('empresas', { exigir_pin_quiosque: exigir }, 'InlineTabs:empresas'))
        .eq('id', empresaAtual.id);
      if (error) throw error;
    },
    onSuccess: (_data, exigir) => {
      qc.invalidateQueries({ queryKey: ['todas-empresas'] });
      toast.success(exigir ? 'PIN do quiosque agora é obrigatório.' : 'PIN do quiosque desativado.');
    },
    onError: (error: Error) => toast.error(safeErrorMessage(error, 'Erro ao atualizar configuração.')),
  });

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="border shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] bg-gradient-to-r from-primary/60 to-primary/90" />
      <Card className="border border-border/30 shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] " />
        <CardHeader>
          <CardTitle className="font-display">Compliance de Jornada</CardTitle>
          <CardDescription>Configurações de REP-P e segurança de registros</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pt-2">
          <div className="max-w-md space-y-4">
            <FormField
              label="Tolerância de Atraso (min)"
              type="number"
              value={cfg.tolerancia_minutos}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setDraft((d) => ({ ...d, tolerancia_minutos: e.target.value }))
              }
            />
            <div className="space-y-4 p-4 rounded-2xl bg-muted/30 border border-border">
              <FormSwitch
                label="Exigir Geolocalização"
                description="Obriga o uso de GPS para bater ponto"
                checked={cfg.exige_geolocalizacao}
                onCheckedChange={(v: boolean) => setDraft((d) => ({ ...d, exige_geolocalizacao: String(v) }))}
              />
              <FormSwitch
                label="Reconhecimento Facial"
                description="Capturar foto em cada registro de jornada"
                checked={cfg.exige_reconhecimento_facial}
                onCheckedChange={(v: boolean) => setDraft((d) => ({ ...d, exige_reconhecimento_facial: String(v) }))}
              />
              <FormSwitch
                label="Ponto Offline"
                description="Permitir batidas sem conexão com internet"
                checked={cfg.permite_ponto_offline}
                onCheckedChange={(v: boolean) => setDraft((d) => ({ ...d, permite_ponto_offline: String(v) }))}
              />
            </div>
            <div className="p-4 rounded-2xl bg-warning/5 border border-warning/20">
              <FormSwitch
                label="Exigir PIN no quiosque"
                description="Matrícula sozinha não basta mais para bater ponto — cadastre o PIN de cada colaborador antes de ativar (tela de edição do colaborador)."
                checked={empresaAtual?.exigir_pin_quiosque ?? false}
                onCheckedChange={(v) => definirExigirPin.mutate(v)}
                disabled={definirExigirPin.isPending || !empresaAtual?.id}
              />
            </div>
          </div>
          {!podeAlterar && (
            <p className="text-sm text-muted-foreground font-body">
              Somente supervisor ou coordenador podem alterar as regras de ponto.
            </p>
          )}
          <Button
            onClick={() => salvarConfig.mutate()}
            disabled={salvarConfig.isPending || !empresaAtual?.id || !podeAlterar}
            className="rounded-xl bg-gradient-to-r from-primary/60 to-primary/90 hover:opacity-90 shadow-lg font-body px-8  h-9"
            className="rounded-xl hover:opacity-90 shadow-lg font-body px-8 h-11"
          >
            {salvarConfig.isPending ? <Spinner size="sm" className="mr-2" /> : null}
            Atualizar Regras
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function AlertasKpiTab() {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();

  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ tipo: '', limite_atencao: '', limite_critico: '' });

  const { data: alertasConfig = [], isLoading } = useQuery({
    queryKey: ['config-alertas-indicadores'],
    queryFn: async () => {
      const { data, error } = await supabase.from('config_alertas_indicadores').select('*').order('tipo');
      if (error) throw error;
      return data || [];
    },
  });

  const criar = useMutation({
    mutationFn: async (d: typeof form) => {
      const { error } = await supabase.from('config_alertas_indicadores').insert(
        validateTablePayload(
          'config_alertas_indicadores',
          {
            tipo: d.tipo,
            limite_atencao: Number(d.limite_atencao),
            limite_critico: Number(d.limite_critico),
          },
          'InlineTabs:config_alertas_indicadores'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['config-alertas-indicadores'] });
      setOpen(false);
      setForm({ tipo: '', limite_atencao: '', limite_critico: '' });
      toast.success('Configuração de alerta criada');
    },
    onError: () => toast.error('Erro ao criar configuração'),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('config_alertas_indicadores').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['config-alertas-indicadores'] });
      toast.success('Configuração removida');
    },
  });

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="border shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] bg-gradient-to-r from-warning to-destructive" />
        <CardHeader className="pb-4 px-6 pt-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-heading font-display flex items-center gap-2">
                <Bell className="h-5 w-5 text-warning" /> Monitoramento de Indicadores
              </CardTitle>
              <CardDescription className="font-body text-sm mt-1">
                Alertas automáticos baseados em limites de tolerância
              </CardDescription>
            </div>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="rounded-xl shadow-glow gap-2">
                  <Plus className="h-4 w-4" /> Novo Alerta
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
              <DialogContent size="sm" className="rounded-2xl">
                <DialogHeader>
                  <DialogTitle>Configurar Limite de Indicador</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label
                      htmlFor={idCampo1}
                      className="text-xs font-bold uppercase tracking-widest text-muted-foreground"
                    >
                      Tipo de Indicador
                    </Label>
                    <Input
                      value={form.tipo}
                      onChange={(e) => setForm((p) => ({ ...p, tipo: e.target.value }))}
                      placeholder="E: turnover, absenteismo, horas_extras"
                      className="rounded-xl border-border"
                      id={idCampo1}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label
                        htmlFor={idCampo2}
                        className="text-xs font-bold uppercase tracking-widest text-muted-foreground"
                      >
                        Limite Atenção (%)
                      </Label>
                      <Input
                        type="number"
                        value={form.limite_atencao}
                        onChange={(e) => setForm((p) => ({ ...p, limite_atencao: e.target.value }))}
                        placeholder="E: 10"
                        className="rounded-xl border-border"
                        id={idCampo2}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label
                        htmlFor={idCampo3}
                        className="text-xs font-bold uppercase tracking-widest text-muted-foreground"
                      >
                        Limite Crítico (%)
                      </Label>
                      <Input
                        type="number"
                        value={form.limite_critico}
                        onChange={(e) => setForm((p) => ({ ...p, limite_critico: e.target.value }))}
                        placeholder="E: 20"
                        className="rounded-xl border-border"
                        id={idCampo3}
                      />
                    </div>
                  </div>
                  <Button
                    onClick={() => criar.mutate(form)}
                    disabled={!form.tipo || !form.limite_atencao || !form.limite_critico || criar.isPending}
                    className="w-full rounded-xl shadow-glow  h-9  mt-2"
                  >
                    {criar.isPending ? <Spinner size="sm" className="mr-2" /> : <Save className="mr-2 h-4 w-4" />}
                    Salvar Configuração
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-12 flex justify-center">
                <Spinner size="lg" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30 border-b border-border">
                    <TableHead className="font-display font-semibold py-4 pl-6">Tipo de Indicador</TableHead>
                  <TableRow className="bg-muted/30 border-b border-border/20">
                    <TableHead className="font-display font-semibold pl-6">Tipo de Indicador</TableHead>
                    <TableHead className="font-display font-semibold">Limite Atenção</TableHead>
                    <TableHead className="font-display font-semibold">Limite Crítico</TableHead>
                    <TableHead className="font-display font-semibold hidden sm:table-cell">Última Alteração</TableHead>
                    <TableHead className="w-[80px] text-right pr-6"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {alertasConfig.map((a) => (
                    <TableRow key={a.id} className="hover:bg-accent/10 transition-colors group">
                      <TableCell className="font-body font-bold capitalize pl-6">
                      <TableCell className="font-body font-bold capitalize pl-6 ">
                        {a.tipo?.replace(/_/g, ' ')}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="bg-warning/10 text-warning border-warning/30 font-bold px-2 py-0.5 rounded-lg"
                        >
                          {a.limite_atencao}%
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="bg-destructive/10 text-destructive border-destructive/30 font-bold px-2 py-0.5 rounded-lg"
                        >
                          {a.limite_critico}%
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground hidden sm:table-cell font-body">
                        {new Date(a.updated_at).toLocaleDateString('pt-BR')}
                      </TableCell>
                      <TableCell className="text-right pr-6">
                        <ConfirmDialog
                          trigger={
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Excluir"
                              className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          }
                          titulo="Excluir este alerta?"
                          descricao="O alerta desta chave deixa de ser disparado. Sem volta."
                          onConfirm={() => excluir.mutate(a.id)}
                          pendente={excluir.isPending}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                  {alertasConfig.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-16 font-body opacity-40">
                        <div className="flex flex-col items-center gap-3">
                          <Bell className="h-10 w-10" />
                          <p>Nenhum alerta de KPI configurado.</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function IntegracoesTab() {
  const navigate = useNavigate();
  const { data: integracoes = [], isLoading } = useQuery({
    queryKey: ['integracoes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('integracoes').select('*').order('nome');
      if (error) {
        if (error.code === '42P01') return [];
        throw error;
      }
      return data || [];
    },
  });

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="border rounded-2xl overflow-hidden shadow-elevated bg-card">
          <div className="h-[2px] bg-gradient-to-r from-success to-success/60" />
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-heading font-display flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-success/10 flex items-center justify-center">
                  <Plug className="w-3.5 h-3.5 text-success" />
                </div>
                Cadastro Interno de Pessoas
              </CardTitle>
              <Badge
                variant="outline"
                className="text-success border-success/30 bg-success/5 text-[9px] uppercase font-bold px-2 py-0"
              >
                Ativo
              </Badge>
            </div>
            <CardDescription className="text-[11px]">
              Colaboradores, cargos e departamentos cadastrados no próprio DP — sem sincronização externa
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl gap-2 font-body text-xs justify-start hover:bg-success/5 hover:border-success/30 transition-all"
                onClick={() => navigate('/colaboradores')}
              >
                <Plug className="h-3.5 w-3.5" /> Abrir Colaboradores
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="rounded-xl gap-2 font-body text-xs justify-start"
                onClick={() => navigate('/importacao')}
              >
                <Settings className="h-3.5 w-3.5" /> Importar Planilha
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="rounded-xl gap-2 font-body text-xs justify-start"
                onClick={() => navigate('/integracoes')}
              >
                <Settings className="h-3.5 w-3.5" /> Webhook de Mudanças
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] bg-gradient-to-r from-primary to-primary-glow" />
      <Card className="border border-border/30 shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] " />
        <CardHeader className="pb-4 px-6 pt-6">
          <CardTitle className="text-heading font-display flex items-center gap-2">
            <Plug className="h-5 w-5 text-primary" /> Atividade de Integração
          </CardTitle>
          <CardDescription className="font-body text-sm mt-1">
            Status e controle de conexões de APIs de terceiros
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-12 flex justify-center">
                <Spinner size="lg" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30 border-b border-border">
                    <TableHead className="font-display font-semibold py-4 pl-6">Nome</TableHead>
                  <TableRow className="bg-muted/30 border-b border-border/20">
                    <TableHead className="font-display font-semibold pl-6">Nome</TableHead>
                    <TableHead className="font-display font-semibold">Tipo de Conector</TableHead>
                    <TableHead className="font-display font-semibold text-center">Status</TableHead>
                    <TableHead className="font-display font-semibold hidden sm:table-cell">
                      Última Sincronização
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {integracoes.map((i) => (
                    <TableRow key={i.id} className="hover:bg-accent/10 transition-colors group">
                      <TableCell className="font-body font-bold pl-6">{i.nome}</TableCell>
                      <TableCell className="font-body font-bold pl-6 ">{i.nome}</TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">{i.tipo || '-'}</TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant={i.ativa ? 'default' : 'secondary'}
                          className={`rounded-lg text-[10px] font-bold px-2 py-0.5 ${i.ativa ? 'bg-success/20 text-success border-success/30' : ''}`}
                        >
                          {i.ativa ? 'ATIVO' : 'INATIVO'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[10px] text-muted-foreground font-mono hidden sm:table-cell">
                        {i.ultima_sincronizacao
                          ? new Date(i.ultima_sincronizacao).toLocaleString('pt-BR')
                          : 'Nunca sincronizado'}
                      </TableCell>
                    </TableRow>
                  ))}
                  {integracoes.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-16 font-body opacity-40">
                        <div className="flex flex-col items-center gap-3">
                          <Plug className="h-10 w-10" />
                          <p>Nenhuma integração personalizada ativa.</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function WebhooksLogsTab() {
  const { data: webhooksLogs = [], isLoading } = useQuery({
    queryKey: ['webhooks-logs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('webhooks_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) {
        if (error.code === '42P01') return [];
        throw error;
      }
      return data || [];
    },
  });

  const { data: webhookConfigs = [] } = useQuery({
    queryKey: ['webhooks-config-urls'],
    queryFn: async () => {
      const { data, error } = await supabase.from('webhooks_config').select('id, url');
      if (error) {
        if (error.code === '42P01') return [];
        throw error;
      }
      return data || [];
    },
  });

  const urlByWebhookId = new Map(webhookConfigs.map((c) => [c.id, c.url]));

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="border shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] bg-gradient-to-r from-primary-glow to-primary" />
      <Card className="border border-border/30 shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] " />
        <CardHeader className="pb-4 px-6 pt-6">
          <CardTitle className="text-heading font-display flex items-center gap-2">
            <Webhook className="h-5 w-5 text-primary" /> Atividade de Webhooks
          </CardTitle>
          <CardDescription className="font-body text-sm mt-1">
            Últimos 50 eventos recebidos ou disparados via bridge
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-12 flex justify-center">
                <Spinner size="lg" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30 border-b border-border">
                    <TableHead className="font-display font-semibold py-4 pl-6">Endpoint/URL</TableHead>
                  <TableRow className="bg-muted/30 border-b border-border/20">
                    <TableHead className="font-display font-semibold pl-6">Endpoint/URL</TableHead>
                    <TableHead className="font-display font-semibold">Evento</TableHead>
                    <TableHead className="font-display font-semibold text-center">Status</TableHead>
                    <TableHead className="font-display font-semibold hidden sm:table-cell pr-6 text-right">
                      Data/Hora
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {webhooksLogs.map((w) => (
                    <TableRow key={w.id} className="hover:bg-accent/10 transition-colors">
                      <TableCell className="font-mono text-[10px] max-w-[200px] truncate pl-6 text-muted-foreground">
                        {urlByWebhookId.get(w.webhook_id ?? '') || '-'}
                      </TableCell>
                      <TableCell className="text-xs font-bold text-foreground">{w.evento || '-'}</TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant={w.status_code === 200 ? 'outline' : 'destructive'}
                          className={`rounded-lg text-[10px] font-bold px-2 py-0.5 ${w.status_code === 200 ? 'bg-success/10 text-success border-success/30' : ''}`}
                        >
                          {w.status_code || '-'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[11px] text-muted-foreground font-body hidden sm:table-cell pr-6 text-right">
                        {w.created_at ? new Date(w.created_at).toLocaleString('pt-BR') : '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                  {webhooksLogs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-16 font-body opacity-40">
                        <div className="flex flex-col items-center gap-3">
                          <Webhook className="h-10 w-10" />
                          <p>Nenhum log de webhook registrado.</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
