import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { CPFInput } from '@/components/ui/cpf-input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { CandidatoRow } from '@/types/recrutamento';
import { validarCandidato, type CandidatoFormValores } from '@/components/recrutamento/candidatoForm';

/**
 * DIÁLOGO DE CADASTRO E EDIÇÃO DE CANDIDATO.
 *
 * `recrutamentoService.criarCandidato`/`atualizarCandidato` existiam sem
 * nenhum consumidor: a aba Candidatos só listava e inscrevia em vaga, então um
 * cadastro errado (e-mail, CPF, pretensão) não tinha como ser corrigido no
 * sistema. Os limites abaixo espelham `candidatoSchema`
 * (src/schemas/recrutamento.ts:28) para o erro aparecer antes do servidor.
 */
interface CandidatoFormDialogProps {
  aberto: boolean;
  onFechar: () => void;
  /** `null` cadastra; preenchido edita. */
  candidato: CandidatoRow | null;
  onSalvar: (valores: CandidatoFormValores) => void;
  salvando?: boolean;
}

const VAZIO: CandidatoFormValores = {
  nome: '',
  email: null,
  telefone: null,
  cpf: null,
  linkedin: null,
  formacao: null,
  experiencia_anos: null,
  pretensao_salarial: null,
  origem: null,
  observacoes: null,
  resumo_para_gestor: null,
};

function doCandidato(candidato: CandidatoRow | null): CandidatoFormValores {
  if (!candidato) return VAZIO;
  return {
    nome: candidato.nome ?? '',
    email: candidato.email ?? null,
    telefone: candidato.telefone ?? null,
    cpf: candidato.cpf ?? null,
    linkedin: candidato.linkedin ?? null,
    formacao: candidato.formacao ?? null,
    experiencia_anos: candidato.experiencia_anos ?? null,
    pretensao_salarial: candidato.pretensao_salarial ?? null,
    origem: candidato.origem ?? null,
    observacoes: candidato.observacoes ?? null,
    resumo_para_gestor: candidato.resumo_para_gestor ?? null,
  };
}

export function CandidatoFormDialog({
  aberto,
  onFechar,
  candidato,
  onSalvar,
  salvando = false,
}: CandidatoFormDialogProps) {
  const [valores, setValores] = useState<CandidatoFormValores>(() => doCandidato(candidato));
  const [erro, setErro] = useState<string | null>(null);

  // Reabrir o diálogo tem de recarregar o cadastro em foco. Ajuste durante a
  // renderização (padrão de estado derivado do React) em vez de useEffect:
  // com efeito, o formulário pisca com os valores do candidato anterior.
  const identidade = aberto ? (candidato?.id ?? 'novo') : null;
  const [ultimaIdentidade, setUltimaIdentidade] = useState<string | null>(identidade);
  if (identidade !== ultimaIdentidade) {
    setUltimaIdentidade(identidade);
    setValores(doCandidato(candidato));
    setErro(null);
  }

  const editando = !!candidato;

  const trocar = <K extends keyof CandidatoFormValores>(campo: K, valor: CandidatoFormValores[K]) =>
    setValores((atual) => ({ ...atual, [campo]: valor }));

  const texto = (campo: keyof CandidatoFormValores) => (bruto: string) =>
    trocar(campo, (bruto.trim() === '' ? null : bruto) as CandidatoFormValores[typeof campo]);

  const enviar = () => {
    const problema = validarCandidato(valores);
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    onSalvar({ ...valores, nome: valores.nome.trim() });
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent size="lg" className="max-h-[90vh] overflow-y-auto" data-testid="dialog-candidato">
        <DialogHeader>
          <DialogTitle>{editando ? 'Editar candidato' : 'Novo candidato'}</DialogTitle>
          <DialogDescription>
            {editando
              ? 'Correções aqui valem para o cadastro e para todas as candidaturas dele.'
              : 'O candidato fica no cadastro e pode ser inscrito em uma vaga depois.'}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="candidato-nome">Nome *</Label>
            <Input
              id="candidato-nome"
              value={valores.nome}
              onChange={(e) => trocar('nome', e.target.value)}
              maxLength={200}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="candidato-email">E-mail</Label>
            <Input
              id="candidato-email"
              type="email"
              value={valores.email ?? ''}
              onChange={(e) => texto('email')(e.target.value)}
              maxLength={320}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="candidato-telefone">Telefone</Label>
            <Input
              id="candidato-telefone"
              value={valores.telefone ?? ''}
              onChange={(e) => texto('telefone')(e.target.value)}
              maxLength={20}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="candidato-cpf">CPF</Label>
            <CPFInput
              id="candidato-cpf"
              value={valores.cpf ?? ''}
              onChange={(v) => trocar('cpf', v === '' ? null : v)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="candidato-linkedin">LinkedIn</Label>
            <Input
              id="candidato-linkedin"
              value={valores.linkedin ?? ''}
              onChange={(e) => texto('linkedin')(e.target.value)}
              maxLength={300}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="candidato-formacao">Formação</Label>
            <Input
              id="candidato-formacao"
              value={valores.formacao ?? ''}
              onChange={(e) => texto('formacao')(e.target.value)}
              maxLength={200}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="candidato-origem">Origem</Label>
            <Input
              id="candidato-origem"
              value={valores.origem ?? ''}
              onChange={(e) => texto('origem')(e.target.value)}
              maxLength={100}
              placeholder="Indicação, LinkedIn, Website..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="candidato-experiencia">Anos de experiência</Label>
            <Input
              id="candidato-experiencia"
              type="number"
              min={0}
              max={70}
              value={valores.experiencia_anos ?? ''}
              onChange={(e) =>
                trocar('experiencia_anos', e.target.value === '' ? null : Math.trunc(Number(e.target.value)))
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="candidato-pretensao">Pretensão salarial (R$)</Label>
            <Input
              id="candidato-pretensao"
              type="number"
              min={0}
              step="0.01"
              value={valores.pretensao_salarial ?? ''}
              onChange={(e) => trocar('pretensao_salarial', e.target.value === '' ? null : Number(e.target.value))}
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="candidato-observacoes">Observações</Label>
            <Textarea
              id="candidato-observacoes"
              value={valores.observacoes ?? ''}
              onChange={(e) => texto('observacoes')(e.target.value)}
              maxLength={5000}
              rows={3}
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="candidato-resumo">Resumo para o gestor</Label>
            <Textarea
              id="candidato-resumo"
              aria-describedby="candidato-resumo-ajuda"
              value={valores.resumo_para_gestor ?? ''}
              onChange={(e) => texto('resumo_para_gestor')(e.target.value)}
              maxLength={2000}
              rows={3}
            />
            <p id="candidato-resumo-ajuda" className="text-xs text-muted-foreground">
              O gestor da vaga lê o nome e este texto, e mais nada do cadastro. Não escreva telefone, e-mail, CPF nem
              endereço.
            </p>
          </div>
        </div>

        {erro && (
          <p role="alert" className="text-sm text-destructive" data-testid="erro-candidato">
            {erro}
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={enviar} disabled={salvando} data-testid="confirmar-candidato">
            {salvando ? 'Salvando...' : editando ? 'Salvar alterações' : 'Cadastrar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
