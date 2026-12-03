/**
 * @fileoverview Etapa 072 (docs/qa/04-PLANO.md) — estado de erro padrão para
 * consulta que falhou.
 *
 * Mesmo desenho do `EstadoErroJornada` (OnboardingPage): cartão tracejado,
 * alerta e ação de nova tentativa. Quando a consulta falha a tela mostra ISTO,
 * nunca lista vazia, contador zerado ou "nenhum registro" — falha de leitura
 * não é ausência de dado.
 */
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { mensagemErroConsulta } from '@/lib/supabaseResult';

interface EstadoErroConsultaProps {
  /** O que falhou, em linguagem de negócio ("Não foi possível carregar o dashboard"). */
  titulo: string;
  /** Erro devolvido pela consulta; a mensagem dele é exibida. */
  erro?: unknown;
  /** Ação de nova tentativa (normalmente o `refetch` da consulta). */
  onTentarNovamente?: () => void;
  className?: string;
}

export function EstadoErroConsulta({ titulo, erro, onTentarNovamente, className }: EstadoErroConsultaProps) {
  return (
    <Card
      role="alert"
      data-testid="estado-erro-consulta"
      className={cn('border border-dashed border-destructive/40 bg-destructive/5', className)}
    >
      <CardContent className="flex flex-col items-center text-center gap-3 py-10 px-6">
        <div className="rounded-2xl p-3 bg-destructive/10">
          <AlertTriangle className="h-6 w-6 text-destructive" />
        </div>
        <div className="space-y-1">
          <p className="font-semibold text-foreground">{titulo}</p>
          <p className="text-sm text-muted-foreground max-w-md">{mensagemErroConsulta(erro)}</p>
        </div>
        {onTentarNovamente && (
          <Button variant="outline" size="sm" onClick={onTentarNovamente} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            Tentar novamente
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export default EstadoErroConsulta;
