import React from 'react';
import { motion } from 'framer-motion';
import { DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { CascadeDialogFrame } from '@/components/ui/cascade-dialog';
import { cascadeItemVariants } from '@/components/ui/cascade-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trophy, Plus, Trash2, Sparkles } from 'lucide-react';
import { premiacoesService } from '@/services/premiacoesService';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';

const REGRAS_INICIAIS = [
  {
    titulo: 'Bônus de Batimento',
    tipo_calculo: 'valor_fixo',
    valor_base: 500,
    configuracao: { condicao_metrica: 'atingimento_meta' },
  },
];

interface CampaignWizardProps {
  isOpen: boolean;
  onClose: () => void;
  empresaId?: string;
}

export function CampaignWizard({ isOpen, onClose, empresaId }: CampaignWizardProps) {
  const queryClient = useQueryClient();
  const [step, setStep] = React.useState(1);
  const formInicial = {
    nome: '',
    descricao: '',
    data_inicio: '',
    data_fim: '',
    orcamento_estimado: 0,
    empresa_id: empresaId,
    status: 'ativo',
  };
  const [formData, setFormData] = React.useState(formInicial);

  const [rules, setRules] = React.useState(REGRAS_INICIAIS);
  const [saving, setSaving] = React.useState(false);

  const fechar = () => {
    if (saving) return;
    setStep(1);
    setFormData(formInicial);
    setRules(REGRAS_INICIAIS);
    onClose();
  };

  const handleSave = async (status: 'rascunho' | 'ativo') => {
    if (saving) return;
    if (!empresaId) {
      toast.error('Empresa não identificada.');
      return;
    }
    if (!formData.nome.trim() || !formData.data_inicio || !formData.data_fim) {
      toast.error('Preencha nome, início e fim da campanha.');
      return;
    }
    if (rules.some((r) => !r.titulo.trim())) {
      toast.error('Toda regra precisa de um nome.');
      return;
    }
    setSaving(true);
    let campanhaCriada = false;
    try {
      const campanha = await premiacoesService.criarCampanha({
        ...formData,
        status,
        empresa_id: empresaId,
      });
      campanhaCriada = true;

      for (const rule of rules) {
        await premiacoesService.criarRegra({
          ...rule,
          campanha_id: campanha.id,
        });
      }

      queryClient.invalidateQueries({ queryKey: ['premiacoes_campanhas'] });
      toast.success(status === 'rascunho' ? 'Rascunho da campanha salvo.' : 'Campanha estratégica criada com sucesso!');
      setStep(1);
      setFormData(formInicial);
      setRules(REGRAS_INICIAIS);
      onClose();
    } catch (e) {
      if (campanhaCriada) {
        queryClient.invalidateQueries({ queryKey: ['premiacoes_campanhas'] });
        toast.error('A campanha foi criada, mas nem todas as regras foram salvas.');
      } else {
        toast.error('Erro ao criar campanha.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    /* MESMA janela de "Pendências": a moldura `CascadeDialogFrame` é a fonte
       única da coreografia (véu, caixa de dentro para fora, cascata dos blocos
       e fechamento na ordem inversa). Só a largura e o conteúdo são deste
       formulário — nenhuma animação nova. */
    <CascadeDialogFrame
      open={isOpen}
      onOpenChange={(aberto) => !aberto && fechar()}
      blocks={3}
      className="sm:max-w-[600px]"
    >
      <motion.div variants={cascadeItemVariants}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-primary" />
            Configurar Nova Campanha de Incentivo
          </DialogTitle>
          <DialogDescription>Defina o período, orçamento e as regras de cálculo para este ciclo.</DialogDescription>
        </DialogHeader>
      </motion.div>

      <motion.div variants={cascadeItemVariants}>
        <div className="grid gap-6 py-4">
          {step === 1 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2">
                <Label htmlFor="premios-nome-da-campanha">Nome da Campanha</Label>
                <Input
                  id="premios-nome-da-campanha"
                  placeholder="Ex: Campanha de Vendas Q2"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="premios-inicio">Início</Label>
                  <Input
                    id="premios-inicio"
                    type="date"
                    value={formData.data_inicio}
                    onChange={(e) => setFormData({ ...formData, data_inicio: e.target.value })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="premios-fim">Fim</Label>
                  <Input
                    id="premios-fim"
                    type="date"
                    value={formData.data_fim}
                    onChange={(e) => setFormData({ ...formData, data_fim: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="premios-orcamento-maximo-estimado">Orçamento Máximo Estimado</Label>
                <Input
                  id="premios-orcamento-maximo-estimado"
                  type="number"
                  placeholder="R$ 0,00"
                  value={formData.orcamento_estimado}
                  onChange={(e) => setFormData({ ...formData, orcamento_estimado: Number(e.target.value) })}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-primary/5 p-4 rounded-xl border border-primary/10 flex items-start gap-3">
                <Sparkles className="h-5 w-5 text-primary mt-1" />
                <div>
                  <h4 className="text-sm font-bold text-primary">Regras-modelo</h4>
                  <p className="text-[10px] text-muted-foreground">
                    Adiciona regras de exemplo de meta de vendas; ajuste nomes, valores e critérios antes de salvar.
                  </p>
                  <Button
                    variant="link"
                    className="p-0 h-auto text-[10px] font-bold text-primary"
                    onClick={() => {
                      setRules([
                        ...rules,
                        {
                          titulo: 'Atingimento Meta Vendas',
                          tipo_calculo: 'percentual_comissao',
                          valor_base: 5,
                          configuracao: { condicao_metrica: 'meta_vendas > 100%' },
                        },
                        {
                          titulo: 'Superação de Meta (Kicker)',
                          tipo_calculo: 'valor_fixo',
                          valor_base: 1000,
                          configuracao: { condicao_metrica: 'meta_vendas > 120%' },
                        },
                      ]);
                      toast.success('Regras-modelo adicionadas.');
                    }}
                  >
                    Adicionar regras-modelo
                  </Button>
                </div>
              </div>
              <div className="flex justify-between items-center pt-2">
                <Label htmlFor="premios-regras-de-premiacao" className="text-sm font-bold">
                  Regras de Premiação
                </Label>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-[10px]"
                  onClick={() =>
                    setRules([
                      ...rules,
                      { titulo: '', tipo_calculo: 'valor_fixo', valor_base: 0, configuracao: { condicao_metrica: '' } },
                    ])
                  }
                >
                  <Plus className="h-3 w-3 mr-1" /> Adicionar Regra
                </Button>
              </div>
              {rules.map((rule, idx) => {
                const patch = (changes: Record<string, unknown>) =>
                  setRules(rules.map((r, i) => (i === idx ? { ...r, ...changes } : r)));
                return (
                  <div key={idx} className="p-3 border rounded-xl space-y-3 relative group">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Excluir"
                      className="w-6 absolute right-2 top-2 text-destructive opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100"
                      onClick={() => setRules(rules.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        id="premios-regras-de-premiacao"
                        placeholder="Nome da Regra"
                        value={rule.titulo}
                        onChange={(e) => patch({ titulo: e.target.value })}
                      />
                      <Select value={rule.tipo_calculo} onValueChange={(v) => patch({ tipo_calculo: v })}>
                        <SelectTrigger>
                          <SelectValue placeholder="Tipo" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="valor_fixo">Valor Fixo</SelectItem>
                          <SelectItem value="percentual_salario">% do Salário Base</SelectItem>
                          <SelectItem value="percentual_comissao">% de Comissão</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        type="number"
                        placeholder="Valor/Base"
                        value={rule.valor_base}
                        onChange={(e) => patch({ valor_base: Number(e.target.value) })}
                      />
                      <Input
                        placeholder="Critério (Ex: Meta > 100%)"
                        value={rule.configuracao?.condicao_metrica ?? ''}
                        onChange={(e) => patch({ configuracao: { condicao_metrica: e.target.value } })}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>

      <motion.div variants={cascadeItemVariants}>
        <DialogFooter>
          {step === 1 ? (
            <Button className="w-full" onClick={() => setStep(2)}>
              Próximo: Regras de Pagamento
            </Button>
          ) : (
            <div className="flex gap-2 w-full">
              <Button variant="outline" disabled={saving} onClick={() => setStep(1)}>
                Voltar
              </Button>
              <Button variant="secondary" className="flex-1" disabled={saving} onClick={() => handleSave('rascunho')}>
                Salvar Rascunho
              </Button>
              <Button className="flex-2" disabled={saving} onClick={() => handleSave('ativo')}>
                Lançar Campanha
              </Button>
            </div>
          )}
        </DialogFooter>
      </motion.div>
    </CascadeDialogFrame>
  );
}
