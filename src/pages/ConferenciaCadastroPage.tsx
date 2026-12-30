import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ListChecks, Users } from 'lucide-react';
import { toast } from 'sonner';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { SearchInput } from '@/components/ui/search-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { StatCard } from '@/components/ui/stat-card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CadastrosIncompletos } from '@/components/conferencia-cadastro/CadastrosIncompletos';
import { DiferencasDaPessoa } from '@/components/conferencia-cadastro/DiferencasDaPessoa';
import { DiferencasResolvidas } from '@/components/conferencia-cadastro/DiferencasResolvidas';
import { nomeDoCampo, type escolhasEmOrdem } from '@/components/conferencia-cadastro/camposCadastro';
import { useEmpresas } from '@/hooks/useEmpresas';
import { conferenciaCadastroService, type Diferenca } from '@/services/conferenciaCadastroService';
import { registrarAcessoPII } from '@/services/piiAccessLogService';
import { safeErrorMessage } from '@/utils/safeError';

const POR_VEZ = 20;
const TODOS = 'todos';
const semAcento = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/**
 * Conferência da carga de pessoas (E231). O RH escolhe, campo a campo, qual origem está
 * certa e vê quem ainda tem cadastro incompleto. O banco grava a escolha, quem fez e
 * quando, e recusa quem não é do RH.
 */
export default function ConferenciaCadastroPage() {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;
  const cliente = useQueryClient();
  const [busca, setBusca] = useState('');
  const [campo, setCampo] = useState(TODOS);
  const [visiveis, setVisiveis] = useState(POR_VEZ);
  const [salvando, setSalvando] = useState<string | null>(null);

  const consulta = useQuery({
    queryKey: ['conferencia-cadastro', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      const [diferencas, situacoes] = await Promise.all([
        conferenciaCadastroService.listarDiferencas(empresaId!),
        conferenciaCadastroService.listarSituacoes(empresaId!),
      ]);
      const nomes = await conferenciaCadastroService.nomesDasListas(
        [...new Set(diferencas.map((d) => d.campo))],
        empresaId!
      );
      for (const s of situacoes) nomes[s.colaborador_id] = s.nome_completo;
      return { diferencas, situacoes, nomes };
    },
  });
  const { diferencas, situacoes, nomes } = consulta.data ?? { diferencas: [], situacoes: [], nomes: {} };
  const lidas = situacoes.length;

  // A tela mostra CPF, salário e contato: fica registrado quem abriu.
  useEffect(() => {
    if (lidas > 0) void registrarAcessoPII('colaboradores', 'select', { empresaId, registroCount: lidas });
  }, [empresaId, lidas]);

  const { pendentes, resolvidas, pessoas, campos } = useMemo(() => {
    const termo = semAcento(busca.trim());
    const bate = (id: string) => !termo || semAcento(nomes[id] ?? '').includes(termo);
    const abertas = diferencas.filter((d) => d.situacao === 'pendente');
    const porPessoa = new Map<string, Diferenca[]>();
    for (const d of abertas) {
      if (!bate(d.colaborador_id)) continue;
      porPessoa.set(d.colaborador_id, [...(porPessoa.get(d.colaborador_id) ?? []), d]);
    }
    return {
      pendentes: abertas,
      resolvidas: diferencas
        .filter((d) => d.situacao === 'resolvida' && bate(d.colaborador_id))
        .sort((a, b) => (b.escolhido_em ?? '').localeCompare(a.escolhido_em ?? '')),
      // O filtro escolhe a pessoa, e o cartão continua inteiro: situação e data de saída se resolvem juntas.
      pessoas: [...porPessoa]
        .filter(([, lista]) => campo === TODOS || lista.some((d) => d.campo === campo))
        .sort(([a], [b]) => (nomes[a] ?? '').localeCompare(nomes[b] ?? '', 'pt-BR')),
      campos: [...new Set(abertas.map((d) => d.campo))].sort((a, b) =>
        nomeDoCampo(a).localeCompare(nomeDoCampo(b), 'pt-BR')
      ),
    };
  }, [diferencas, nomes, busca, campo]);

  const incompletos = useMemo(() => {
    const termo = semAcento(busca.trim());
    return situacoes
      .filter((s) => s.falta_para_ativar.length + s.falta_completar.length > 0)
      .filter((s) => !termo || semAcento(s.nome_completo).includes(termo))
      .sort((a, b) => Number(b.falta_para_ativar.length > 0) - Number(a.falta_para_ativar.length > 0));
  }, [situacoes, busca]);
  const semAtivar = situacoes.filter((s) => s.falta_para_ativar.length > 0).length;

  const confirmar = async (colaboradorId: string, escolhas: ReturnType<typeof escolhasEmOrdem>) => {
    setSalvando(colaboradorId);
    let gravadas = 0;
    const soRegistradas: string[] = [];
    try {
      for (const { diferenca, escolha } of escolhas) {
        try {
          const aplicada = await conferenciaCadastroService.resolver({
            id: diferenca.id,
            origem: escolha.origem,
            valor: escolha.origem === 'outro' ? escolha.valor?.trim() : undefined,
          });
          gravadas++;
          // Manter o cadastro atual não muda nada mesmo: só avisa quando a pessoa escolheu outro valor.
          if (!aplicada && escolha.origem !== 'dp') soRegistradas.push(nomeDoCampo(diferenca.campo));
        } catch (erro) {
          toast.error(
            `${nomeDoCampo(diferenca.campo)} não foi gravado: ${safeErrorMessage(erro, 'tente de novo em instantes.')}`
          );
        }
      }
      if (gravadas > 0) toast.success(gravadas === 1 ? 'Uma escolha gravada' : `${gravadas} escolhas gravadas`);
      if (soRegistradas.length > 0) {
        toast.warning(
          `${soRegistradas.join(', ')}: a escolha ficou registrada, mas não muda o cadastro sozinha. Acerte também na ficha ou na tela de origem.`
        );
      }
      await Promise.all([
        cliente.invalidateQueries({ queryKey: ['conferencia-cadastro'] }),
        gravadas > 0 ? cliente.invalidateQueries({ queryKey: ['colaboradores'] }) : undefined,
      ]);
    } finally {
      setSalvando(null);
    }
  };

  return (
    <PageLayout
      title="Conferência de Cadastro"
      description="Escolha o valor certo quando as origens discordam e complete o que falta em cada pessoa."
    >
      {consulta.isError ? (
        <EstadoErroConsulta onTentarNovamente={() => void consulta.refetch()} />
      ) : consulta.isPending ? (
        <div className="flex justify-center py-16" role="status" aria-label="Carregando a conferência">
          <Spinner />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Diferenças a resolver" value={pendentes.length} icon={ListChecks} />
            <StatCard
              title="Pessoas com diferença"
              value={new Set(pendentes.map((d) => d.colaborador_id)).size}
              icon={Users}
            />
            <StatCard
              title="Não podem ficar ativas"
              value={semAtivar}
              description="Falta dado obrigatório"
              icon={AlertTriangle}
            />
            <StatCard title="Já resolvidas" value={diferencas.length - pendentes.length} icon={CheckCircle2} />
          </div>

          <Tabs defaultValue="diferencas" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList>
                <TabsTrigger value="diferencas">Diferenças</TabsTrigger>
                <TabsTrigger value="incompletos">Cadastro incompleto</TabsTrigger>
                <TabsTrigger value="resolvidas">Já resolvidas</TabsTrigger>
              </TabsList>
              <SearchInput value={busca} onChange={setBusca} placeholder="Buscar pessoa" className="w-full sm:w-72" />
            </div>

            <TabsContent value="diferencas" className="space-y-4">
              {campos.length > 1 && (
                <Select value={campo} onValueChange={setCampo}>
                  <SelectTrigger aria-label="Filtrar por campo" className="w-full sm:w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TODOS}>Todos os campos</SelectItem>
                    {campos.map((c) => (
                      <SelectItem key={c} value={c}>
                        {nomeDoCampo(c)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {pessoas.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title={pendentes.length === 0 ? 'Nenhuma diferença a resolver' : 'Ninguém com esse filtro'}
                  description={
                    pendentes.length === 0
                      ? 'Quando a carga achar valores diferentes para a mesma pessoa, eles aparecem aqui.'
                      : 'Limpe a busca ou escolha outro campo.'
                  }
                />
              ) : (
                pessoas
                  .slice(0, visiveis)
                  .map(([id, lista]) => (
                    <DiferencasDaPessoa
                      key={id}
                      colaboradorId={id}
                      nome={nomes[id] ?? 'Pessoa arquivada'}
                      diferencas={lista}
                      nomes={nomes}
                      salvando={salvando === id}
                      onConfirmar={(escolhas) => void confirmar(id, escolhas)}
                    />
                  ))
              )}
              {pessoas.length > visiveis && (
                <Button variant="outline" className="w-full" onClick={() => setVisiveis((v) => v + POR_VEZ)}>
                  Mostrar mais {Math.min(POR_VEZ, pessoas.length - visiveis)} de {pessoas.length - visiveis}
                </Button>
              )}
            </TabsContent>

            <TabsContent value="incompletos">
              {incompletos.length === 0 ? (
                <EmptyState icon={CheckCircle2} title="Nenhum cadastro incompleto" />
              ) : (
                <CadastrosIncompletos pessoas={incompletos} />
              )}
            </TabsContent>

            <TabsContent value="resolvidas">
              {resolvidas.length === 0 ? (
                <EmptyState title="Nada resolvido ainda" />
              ) : (
                <DiferencasResolvidas diferencas={resolvidas} nomes={nomes} />
              )}
            </TabsContent>
          </Tabs>
        </div>
      )}
    </PageLayout>
  );
}
