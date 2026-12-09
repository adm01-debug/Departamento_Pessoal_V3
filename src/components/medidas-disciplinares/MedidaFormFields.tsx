import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { artigosCLT, tipoLabels, type MedidaFormFieldsProps, type MedidaFormState } from './medidaFormConstants';
import { DIAS_SUSPENSAO_MAX, motivoRecusaDiasSuspensao } from '@/schemas/medidasIntegracao';
import { Scale, Users, Sparkles } from 'lucide-react';

/** Campos da medida disciplinar, compartilhados entre registrar e corrigir rascunho (QA 172). */
export function MedidaFormFields({
  form,
  setForm,
  colaboradores,
  sugestao,
  colaboradorTravado = false,
  mostrarSugestao = true,
}: MedidaFormFieldsProps) {
  // Art. 474 da CLT: o `max` do input não impede digitar 45, e a recusa precisa
  // aparecer antes de o registro chegar ao banco. Campo ainda vazio não é erro
  // para mostrar (só trava o botão, lá na tela que submete).
  const recusaDias =
    form.dias_suspensao.trim() === '' ? null : motivoRecusaDiasSuspensao(form.tipo, form.dias_suspensao);
  return (
    <div className="space-y-3">
      <div>
        <Label htmlFor="medidas-colaborador">Colaborador *</Label>
        <Select
          value={form.colaborador_id}
          disabled={colaboradorTravado}
          onValueChange={(v) => setForm((p) => ({ ...p, colaborador_id: v }))}
        >
          <SelectTrigger id="medidas-colaborador">
            <SelectValue placeholder="Selecione o colaborador" />
          </SelectTrigger>
          <SelectContent>
            {colaboradores.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.nome_completo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {mostrarSugestao && sugestao && form.colaborador_id && (
        <Alert className="border-primary/40 bg-primary/5">
          <Sparkles className="h-4 w-4 text-primary" />
          <AlertDescription className="text-xs">
            <div className="font-medium mb-1">
              Sugestão CLT:{' '}
              <Badge variant="outline" className="ml-1">
                {tipoLabels[sugestao.tipo_sugerido] ?? sugestao.tipo_sugerido}
              </Badge>
            </div>
            <div className="text-muted-foreground">{sugestao.justificativa}</div>
            {form.tipo !== sugestao.tipo_sugerido && (
              <button
                type="button"
                className="mt-2 text-primary underline text-xs"
                onClick={() => setForm((p) => ({ ...p, tipo: sugestao.tipo_sugerido }))}
              >
                Aplicar sugestão
              </button>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div>
        <Label htmlFor="medidas-tipo">Tipo *</Label>
        <Select value={form.tipo} onValueChange={(v) => setForm((p) => ({ ...p, tipo: v }))}>
          <SelectTrigger id="medidas-tipo">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(tipoLabels).map(([k, v]) => (
              <SelectItem key={k} value={k}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label htmlFor="medidas-gravidade">Gravidade</Label>
        <Select value={form.gravidade} onValueChange={(v) => setForm((p) => ({ ...p, gravidade: v }))}>
          <SelectTrigger id="medidas-gravidade">
            <SelectValue placeholder="Selecione a gravidade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="leve">Leve</SelectItem>
            <SelectItem value="media">Média</SelectItem>
            <SelectItem value="grave">Grave</SelectItem>
            <SelectItem value="gravissima">Gravíssima</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="medidas-data-ocorrencia">Data Ocorrência *</Label>
          <Input
            id="medidas-data-ocorrencia"
            type="date"
            value={form.data_ocorrencia}
            onChange={(e) => setForm((p) => ({ ...p, data_ocorrencia: e.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor="medidas-data-conhecimento">Data Conhecimento</Label>
          <Input
            id="medidas-data-conhecimento"
            type="date"
            value={form.data_conhecimento_fato}
            onChange={(e) => setForm((p) => ({ ...p, data_conhecimento_fato: e.target.value }))}
          />
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground -mt-2">
        CLT: prescrição em 60 dias após ocorrência • imediatidade em 30 dias após conhecimento.
      </p>

      {form.tipo === 'suspensao' && (
        <div>
          <Label htmlFor="medidas-dias-suspensao">Dias de Suspensão (máx. 30 dias — CLT Art. 474)</Label>
          <Input
            id="medidas-dias-suspensao"
            type="number"
            min={1}
            max={DIAS_SUSPENSAO_MAX}
            value={form.dias_suspensao}
            onChange={(e) => setForm((p) => ({ ...p, dias_suspensao: e.target.value }))}
            aria-invalid={!!recusaDias}
          />
          {recusaDias && (
            <Alert variant="destructive" className="mt-2 py-2">
              <Scale className="h-4 w-4" />
              <AlertDescription className="text-xs">{recusaDias}</AlertDescription>
            </Alert>
          )}
        </div>
      )}

      <div className="space-y-3 p-3 rounded-xl bg-muted/50 border border-border/30">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Scale className="h-4 w-4" /> Embasamento Legal
        </div>
        <div>
          <Label htmlFor="medidas-artigo-clt">Artigo CLT</Label>
          <Select value={form.artigo_clt} onValueChange={(v) => setForm((p) => ({ ...p, artigo_clt: v }))}>
            <SelectTrigger id="medidas-artigo-clt">
              <SelectValue placeholder="Selecione o artigo" />
            </SelectTrigger>
            <SelectContent>
              {artigosCLT.map((a) => (
                <SelectItem key={a.value} value={a.value}>
                  {a.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-3 p-3 rounded-xl bg-muted/50 border border-border/30">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Users className="h-4 w-4" /> Testemunhas
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="medidas-testemunha-1-nome">Nome 1</Label>
            <Input
              id="medidas-testemunha-1-nome"
              value={form.testemunha_1_nome}
              onChange={(e) => setForm((p) => ({ ...p, testemunha_1_nome: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="medidas-testemunha-1-cpf">CPF 1</Label>
            <Input
              id="medidas-testemunha-1-cpf"
              value={form.testemunha_1_cpf}
              onChange={(e) => setForm((p) => ({ ...p, testemunha_1_cpf: e.target.value }))}
              placeholder="000.000.000-00"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="medidas-testemunha-2-nome">Nome 2</Label>
            <Input
              id="medidas-testemunha-2-nome"
              value={form.testemunha_2_nome}
              onChange={(e) => setForm((p) => ({ ...p, testemunha_2_nome: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="medidas-testemunha-2-cpf">CPF 2</Label>
            <Input
              id="medidas-testemunha-2-cpf"
              value={form.testemunha_2_cpf}
              onChange={(e) => setForm((p) => ({ ...p, testemunha_2_cpf: e.target.value }))}
              placeholder="000.000.000-00"
            />
          </div>
        </div>
      </div>

      <div>
        <Label htmlFor="medidas-documento-url">URL Documento Assinado</Label>
        <Input
          id="medidas-documento-url"
          value={form.documento_url}
          onChange={(e) => setForm((p) => ({ ...p, documento_url: e.target.value }))}
          placeholder="https://..."
        />
      </div>

      <div className="flex items-center gap-2">
        <Checkbox
          id="medidas-recusa-assinatura"
          checked={form.recusa_assinatura}
          onCheckedChange={(c) => setForm((p) => ({ ...p, recusa_assinatura: !!c }))}
        />
        <Label htmlFor="medidas-recusa-assinatura" className="cursor-pointer">
          Colaborador recusou assinar
        </Label>
      </div>
      {form.recusa_assinatura && (
        <div>
          <Label htmlFor="medidas-motivo-recusa">Motivo da Recusa *</Label>
          <Textarea
            id="medidas-motivo-recusa"
            value={form.motivo_recusa}
            onChange={(e) => setForm((p) => ({ ...p, motivo_recusa: e.target.value }))}
            placeholder="Descreva o motivo da recusa para segurança jurídica"
          />
        </div>
      )}

      <div>
        <Label htmlFor="medidas-descricao">Descrição da Ocorrência *</Label>
        <Textarea
          id="medidas-descricao"
          value={form.descricao}
          onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
          placeholder="Descreva detalhadamente a ocorrência..."
          rows={4}
        />
      </div>
    </div>
  );
}
