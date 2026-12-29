import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Loader2, UserRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Diferenca, NomesPorId } from '@/services/conferenciaCadastroService';
import {
  CAMPO_AMOSTRA,
  ehCodigo,
  ehData,
  ehNumero,
  escolhasEmOrdem,
  nomeDaOrigem,
  nomeDoCampo,
  OPCOES,
  origensDe,
  saidaJunto,
  valorLegivel,
  type Escolha,
} from './camposCadastro';

interface Props {
  colaboradorId: string;
  nome: string;
  diferencas: Diferenca[];
  nomes: NomesPorId;
  salvando: boolean;
  onConfirmar: (escolhas: ReturnType<typeof escolhasEmOrdem>) => void;
}

/** Todas as diferenças de uma pessoa, com o valor de cada origem lado a lado. */
export function DiferencasDaPessoa({ colaboradorId, nome, diferencas, nomes, salvando, onConfirmar }: Props) {
  const [escolhas, setEscolhas] = useState<Record<string, Escolha | undefined>>({});
  const prontas = escolhasEmOrdem(diferencas, escolhas);
  const saida = saidaJunto(diferencas, escolhas);
  const marcar = (id: string, escolha: Escolha) => setEscolhas((atual) => ({ ...atual, [id]: escolha }));

  return (
    <Card data-testid={`pessoa-${colaboradorId}`}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <UserRound className="h-4 w-4 text-muted-foreground" aria-hidden />
          {nome}
          <Badge variant="secondary">
            {diferencas.length} {diferencas.length === 1 ? 'diferença' : 'diferenças'}
          </Badge>
        </CardTitle>
        <Button variant="link" size="sm" asChild>
          <Link to={`/colaboradores/${colaboradorId}`}>Abrir cadastro</Link>
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {diferencas.map((d) => {
          const escolha = escolhas[d.id];
          const vaiJunto = saida.tipo !== 'nao' && d.campo === 'data_desligamento';
          const amostra = d.campo === CAMPO_AMOSTRA;
          return (
            <fieldset key={d.id} disabled={salvando || vaiJunto} className="rounded-xl border border-border p-3">
              <legend className="px-1 text-sm font-medium">{nomeDoCampo(d.campo)}</legend>
              {vaiJunto ? (
                <p className="text-sm text-muted-foreground">
                  {saida.tipo === 'junto'
                    ? `A saída em ${valorLegivel(d.campo, saida.data, nomes)} será gravada junto com a situação.`
                    : 'Resolva pela situação, acima.'}
                </p>
              ) : (
                <RadioGroup
                  value={escolha?.origem ?? ''}
                  onValueChange={(origem) => marcar(d.id, { origem, valor: escolha?.valor })}
                  className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
                  aria-label={`${nomeDoCampo(d.campo)} de ${nome}`}
                >
                  {origensDe(d).map(({ origem, valor }) => (
                    <Label
                      key={origem}
                      className="flex cursor-pointer items-start gap-2 rounded-lg border border-border p-2 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
                    >
                      <RadioGroupItem value={origem} disabled={!valor} className="mt-0.5" />
                      <span className="min-w-0">
                        <span className="block text-xs text-muted-foreground">
                          {amostra ? 'Cadastro sorteado' : nomeDaOrigem(origem)}
                        </span>
                        <span className="block break-words text-sm">
                          {amostra ? 'Conferi, está certo' : valorLegivel(d.campo, valor, nomes)}
                        </span>
                      </span>
                    </Label>
                  ))}
                  {/* Código se escolhe na ficha; a situação tem regra própria no banco. */}
                  {!ehCodigo(d.campo) && d.campo !== 'status' && !amostra && (
                    <div className="flex items-start gap-2 rounded-lg border border-border p-2">
                      <RadioGroupItem value="outro" id={`${d.id}-outro`} className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <Label htmlFor={`${d.id}-outro`} className="block text-xs text-muted-foreground">
                          Outro valor
                        </Label>
                        {OPCOES[d.campo] ? (
                          <Select
                            value={escolha?.origem === 'outro' ? (escolha.valor ?? '') : ''}
                            onValueChange={(valor) => marcar(d.id, { origem: 'outro', valor })}
                          >
                            <SelectTrigger aria-label={`Outro valor de ${nomeDoCampo(d.campo)}`} className="h-8">
                              <SelectValue placeholder="Escolha" />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(OPCOES[d.campo]).map(([valor, rotulo]) => (
                                <SelectItem key={valor} value={valor}>
                                  {rotulo}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : d.campo === 'salario_base' ? (
                          // Digitado como texto, "2.750" entraria no banco como 2,75.
                          <>
                            <Label htmlFor={`${d.id}-valor`} className="sr-only">
                              Outro valor de {nomeDoCampo(d.campo)}
                            </Label>
                            <CurrencyInput
                              id={`${d.id}-valor`}
                              className="h-8"
                              value={escolha?.origem === 'outro' && escolha.valor ? Number(escolha.valor) : undefined}
                              onChange={(valor) => marcar(d.id, { origem: 'outro', valor: valor ? String(valor) : '' })}
                            />
                          </>
                        ) : (
                          <Input
                            type={ehData(d.campo) ? 'date' : ehNumero(d.campo) ? 'number' : 'text'}
                            aria-label={`Outro valor de ${nomeDoCampo(d.campo)}`}
                            className="h-8"
                            value={escolha?.origem === 'outro' ? (escolha.valor ?? '') : ''}
                            onChange={(e) => marcar(d.id, { origem: 'outro', valor: e.target.value })}
                          />
                        )}
                      </div>
                    </div>
                  )}
                </RadioGroup>
              )}
              {d.campo === 'status' && saida.tipo === 'sem_data' && (
                <p role="alert" className="mt-2 text-sm text-warning">
                  Esta origem não informa a data de saída. Desligue pela tela de Desligamentos e depois volte aqui para
                  manter o cadastro atual.
                </p>
              )}
            </fieldset>
          );
        })}
        <div className="flex justify-end">
          <Button disabled={prontas.length === 0 || salvando} onClick={() => onConfirmar(prontas)} className="gap-2">
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {prontas.length === 0
              ? 'Marque uma opção'
              : `Confirmar ${prontas.length} ${prontas.length === 1 ? 'escolha' : 'escolhas'}`}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
