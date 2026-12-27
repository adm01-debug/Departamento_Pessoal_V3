import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { avaliacaoService } from '@/services/avaliacaoService';
import { safeErrorMessage } from '@/utils/safeError';

/**
 * ABA "COMPETÊNCIAS" — o cadastro que faltava.
 *
 * `competencias_config` existe com policy por empresa e
 * `avaliacaoService.listarCompetencias/criarCompetencia/excluirCompetencia`
 * estavam no serviço **sem nenhum chamador na interface**: por isso a tabela
 * está com 0 linhas em produção. É o catálogo que descreve o que a empresa
 * espera de cada pessoa (nível 1 a 5) — sem ele a avaliação por competência
 * não tem o que comparar.
 */
interface CompetenciasTabProps {
  empresaId?: string;
}

/** Níveis de 1 a 5; o default da coluna `nivel_esperado` é 3. */
const NIVEIS = [1, 2, 3, 4, 5] as const;

const ROTULO_NIVEL: Record<number, string> = {
  1: '1 — Básico',
  2: '2 — Em desenvolvimento',
  3: '3 — Pleno',
  4: '4 — Avançado',
  5: '5 — Referência',
};

interface CompetenciaLinha {
  id: string;
  nome: string;
  descricao: string | null;
  categoria: string | null;
  nivel_esperado: number | null;
  ativo: boolean | null;
}

export function CompetenciasTab({ empresaId }: CompetenciasTabProps) {
  const qc = useQueryClient();
  // Como na tabela: quem gere pessoas cadastra; os demais consultam.
  const { isAdmin, hasRole } = useAuth();
  const podeEditar = isAdmin || hasRole('rh') || hasRole('gestor');
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState('');
  const [descricao, setDescricao] = useState('');
  const [nivel, setNivel] = useState('3');
  const [arquivando, setArquivando] = useState<CompetenciaLinha | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['competencias', empresaId],
    enabled: !!empresaId,
    queryFn: () => avaliacaoService.listarCompetencias(empresaId!),
  });

  const competencias = useMemo(() => (data ?? []) as CompetenciaLinha[], [data]);

  const invalidar = () => qc.invalidateQueries({ queryKey: ['competencias'] });

  const fecharCriacao = () => {
    setCriando(false);
    setNome('');
    setCategoria('');
    setDescricao('');
    setNivel('3');
  };

  const criar = useMutation({
    mutationFn: () =>
      avaliacaoService.criarCompetencia({
        empresa_id: empresaId!,
        nome: nome.trim(),
        categoria: categoria.trim() || null,
        descricao: descricao.trim() || null,
        nivel_esperado: Number(nivel),
        ativo: true,
      }),
    onSuccess: () => {
      invalidar();
      toast.success('Competência cadastrada');
      fecharCriacao();
    },
    onError: (err: unknown) => toast.error(safeErrorMessage(err, 'Não foi possível cadastrar a competência.')),
  });

  const arquivar = useMutation({
    mutationFn: ({ id, motivo }: { id: string; motivo: string }) =>
      avaliacaoService.arquivarCompetencia(id, empresaId!, motivo),
    onSuccess: () => {
      invalidar();
      toast.success('Competência arquivada');
      setArquivando(null);
    },
    onError: (err: unknown) => toast.error(safeErrorMessage(err, 'Não foi possível arquivar a competência.')),
  });

  return (
    <Card className="rounded-2xl border-border shadow-elevated" data-testid="competencias-tab">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 font-display text-base">
            <Award className="h-4 w-4 text-primary" />
            Competências avaliadas
          </CardTitle>
          <CardDescription>
            O catálogo do que a empresa espera de cada pessoa. O nível esperado (1 a 5) é a régua usada na avaliação.
          </CardDescription>
        </div>
        {podeEditar && (
          <Button
            className="shrink-0 gap-2 rounded-xl"
            disabled={!empresaId}
            onClick={() => setCriando(true)}
            data-testid="competencia-nova"
          >
            <Plus className="h-4 w-4" />
            Nova competência
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {!empresaId ? (
          <p className="py-4 text-sm text-muted-foreground">Sem empresa ativa para buscar as competências.</p>
        ) : isLoading ? (
          <div className="flex justify-center p-6">
            <Spinner size="lg" />
          </div>
        ) : isError ? (
          <EstadoErroConsulta
            data-testid="competencias-erro"
            titulo="Não foi possível carregar as competências"
            descricao="A lista não chegou agora. Isto não quer dizer que a empresa não tenha competências cadastradas."
            onTentarNovamente={() => void refetch()}
          />
        ) : !competencias.length ? (
          <p className="py-4 text-sm text-muted-foreground">
            Nenhuma competência cadastrada. Comece pelas 3 ou 4 que o gestor já cobra hoje.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30 hover:bg-muted/30">
                <TableHead className="font-display font-semibold">Competência</TableHead>
                <TableHead className="font-display font-semibold">Categoria</TableHead>
                <TableHead className="font-display font-semibold">Nível esperado</TableHead>
                <TableHead className="font-display font-semibold text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {competencias.map((competencia) => (
                <TableRow key={competencia.id} className="hover:bg-accent/30 transition-colors">
                  <TableCell className="font-body font-medium">
                    {competencia.nome}
                    {competencia.descricao ? (
                      <span className="block text-xs text-muted-foreground">{competencia.descricao}</span>
                    ) : null}
                  </TableCell>
                  <TableCell className="font-body">{competencia.categoria || '—'}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-primary/10 text-primary">
                      {ROTULO_NIVEL[competencia.nivel_esperado ?? 3] ?? competencia.nivel_esperado}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {podeEditar && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-xl text-destructive hover:bg-destructive/5"
                        aria-label={`Arquivar ${competencia.nome}`}
                        disabled={arquivar.isPending}
                        onClick={() => setArquivando(competencia)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <Dialog
          open={criando}
          onOpenChange={(aberto) => {
            if (!aberto) fecharCriacao();
          }}
        >
          <DialogContent className="rounded-2xl">
            <DialogHeader>
              <DialogTitle>Nova competência</DialogTitle>
              <DialogDescription>
                Vale para toda a empresa. O nível esperado é a referência contra a qual o gestor compara na avaliação.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="competencia-nome">Nome</Label>
                <Input
                  id="competencia-nome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Comunicação com o cliente"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="competencia-categoria">Categoria (opcional)</Label>
                <Input
                  id="competencia-categoria"
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value)}
                  placeholder="Comportamental"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="competencia-nivel">Nível esperado</Label>
                <Select value={nivel} onValueChange={setNivel}>
                  <SelectTrigger id="competencia-nivel" aria-label="Nível esperado">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NIVEIS.map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {ROTULO_NIVEL[n]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="competencia-descricao">O que se espera (opcional)</Label>
                <Textarea
                  id="competencia-descricao"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Responde o cliente no mesmo dia e registra o combinado."
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={fecharCriacao} disabled={criar.isPending}>
                Cancelar
              </Button>
              <Button onClick={() => criar.mutate()} disabled={criar.isPending || !nome.trim() || !empresaId}>
                {criar.isPending ? 'Salvando…' : 'Cadastrar'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          abertoExterno={!!arquivando}
          onAbertoExternoChange={(aberto) => {
            if (!aberto) setArquivando(null);
          }}
          titulo="Arquivar competência?"
          descricao={
            arquivando
              ? `"${arquivando.nome}" sai do catálogo da empresa e deixa de aparecer nas próximas avaliações. As avaliações já feitas não mudam, e o RH pode restaurar em Registros excluídos.`
              : ''
          }
          textoConfirmar="Arquivar"
          pedirMotivo
          onConfirm={(motivo) => {
            if (arquivando) return arquivar.mutateAsync({ id: arquivando.id, motivo });
          }}
          pendente={arquivar.isPending}
        />
      </CardContent>
    </Card>
  );
}
