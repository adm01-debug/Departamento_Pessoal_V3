import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { UserCheck, Shield, Building2, X, Ban, FileDown, FileSignature, Gift } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { feriasPDF } from '@/utils/feriasPDF';
import { AssinarAvisoDialog } from './AssinarAvisoDialog';
import { useAssinarAvisoFerias } from '@/hooks/useAssinarAvisoFerias';
import { useSolicitarAdiantamento13 } from '@/hooks/ferias/useAdiantamento13';
import {
  useElegibilidadeAdiantamento13,
  elegibilidadeAdiantamento13,
} from '@/hooks/ferias/useElegibilidadeAdiantamento13';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts';
import { validateTablePayload } from '@/schemas/validate';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import type { Ferias } from '@/types/entities';

interface FeriasActionsProps {
  solicitacao: Ferias;
  onAprovarGestor: (id: string) => void;
  onAprovarRH: (id: string) => void;
  onEnviarContabilidade: (id: string) => void;
  onRejeitar: (id: string) => void;
  onCancelar: (id: string) => void;
}

export function FeriasActions(props: FeriasActionsProps) {
  const { solicitacao } = props;
  const [assinarOpen, setAssinarOpen] = useState(false);
  const { baixarAvisoAssinado } = useAssinarAvisoFerias();
  const solicitarAdiant13 = useSolicitarAdiantamento13();
  const { data: elegibilidade13 } = useElegibilidadeAdiantamento13();
  // Espelha a RLS de `recibos_ferias`: só admin ou RH da empresa grava recibo.
  const { isAdmin, hasRole } = useAuth();
  const podeGerirRH = isAdmin || hasRole('rh');

  if (solicitacao.cancelado || solicitacao.status === 'rejeitada') return null;

  // Baixa o PDF e persiste o recibo em recibos_ferias (a tabela era órfã:
  // o recibo existia só no PDF client-side — §6.2).
  const baixarRecibo = async () => {
    feriasPDF.gerarRecibo(solicitacao);
    // Gestor sem papel `rh` baixa o PDF e não tenta registrar: a RLS recusaria.
    if (!podeGerirRH) return;
    const { error } = await supabase.from('recibos_ferias').insert(
      validateTablePayload(
        'recibos_ferias',
        {
          colaborador_id: solicitacao.colaborador_id,
          empresa_id: solicitacao.empresa_id,
          descricao: `Recibo de férias ${solicitacao.data_inicio} a ${solicitacao.data_fim}`,
          data_inicio: solicitacao.data_inicio,
          data_fim: solicitacao.data_fim,
        },
        'FeriasActions:recibos_ferias'
      )
    );
    if (error) toast.error(safeErrorMessage(error, 'Recibo baixado, mas não foi gravado no servidor.'));
  };

  // Pela tabela, só o RH grava. O gestor decide em FeriasParaDecidir.
  const podeAprovarGestor = podeGerirRH && !solicitacao.aprovado_gestor;
  const podeAssinarRH = solicitacao.aprovado_gestor && !solicitacao.aprovado_rh;
  const podeEnviarContab = solicitacao.aprovado_rh && !solicitacao.enviado_contabilidade;
  const podeRejeitar = podeGerirRH && !solicitacao.aprovado_gestor;
  const temAvisoAssinado = !!solicitacao.aviso_pdf_url;
  // Elegibilidade vem da view `v_ferias_adiant13_elegibilidade` (prazo legal e
  // duplicidade no ano), não só das flags da própria férias.
  const elegivel13 = elegibilidadeAdiantamento13({
    linha: elegibilidade13?.[solicitacao.id],
    enviadoContabilidade: !!solicitacao.enviado_contabilidade,
  });
  // O botão some quando já foi solicitado ou a férias saiu para a contabilidade;
  // nos demais bloqueios ele aparece desabilitado com o motivo no tooltip.
  const podeSolicitar13 = elegivel13.motivo !== 'ja_solicitado' && elegivel13.motivo !== 'enviado_contabilidade';

  return (
    <TooltipProvider>
      <div className="flex gap-0.5">
        {podeAprovarGestor && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                aria-label="Aprovar (Gestor)"
                variant="ghost"
                size="icon"
                className="w-7 rounded-lg hover:bg-success/10 text-success"
                onClick={() => props.onAprovarGestor(solicitacao.id)}
              >
                <UserCheck className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p className="text-xs">Aprovar (Gestor)</p>
            </TooltipContent>
          </Tooltip>
        )}

        {podeAssinarRH && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                aria-label="Assinar Aviso e Aprovar (RH)"
                variant="ghost"
                size="icon"
                className="w-7 rounded-lg hover:bg-success/10 text-success"
                onClick={() => setAssinarOpen(true)}
              >
                <FileSignature className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p className="text-xs">Assinar Aviso e Aprovar (RH)</p>
            </TooltipContent>
          </Tooltip>
        )}

        {podeEnviarContab && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                aria-label="Enviar Contabilidade"
                variant="ghost"
                size="icon"
                className="w-7 rounded-lg hover:bg-info/10 text-info"
                onClick={() => props.onEnviarContabilidade(solicitacao.id)}
              >
                <Building2 className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p className="text-xs">Enviar Contabilidade</p>
            </TooltipContent>
          </Tooltip>
        )}

        {podeRejeitar && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                aria-label="Rejeitar"
                variant="ghost"
                size="icon"
                className="w-7 rounded-lg hover:bg-destructive/10 text-destructive"
                onClick={() => props.onRejeitar(solicitacao.id)}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p className="text-xs">Rejeitar</p>
            </TooltipContent>
          </Tooltip>
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              aria-label="Baixar Recibo"
              variant="ghost"
              size="icon"
              className="w-7 rounded-lg hover:bg-primary/10 text-primary"
              onClick={() => void baixarRecibo()}
            >
              <FileDown className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p className="text-xs">Baixar Recibo</p>
          </TooltipContent>
        </Tooltip>

        {temAvisoAssinado && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                aria-label="Baixar Aviso Assinado"
                variant="ghost"
                size="icon"
                className="w-7 rounded-lg hover:bg-success/10 text-success"
                onClick={() => baixarAvisoAssinado(solicitacao.empresa_id, solicitacao.id)}
              >
                <Shield className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p className="text-xs">Baixar Aviso Assinado</p>
            </TooltipContent>
          </Tooltip>
        )}

        {podeSolicitar13 && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                aria-label={elegivel13.explicacao}
                variant="ghost"
                size="icon"
                className="w-7 rounded-lg hover:bg-warning/10 text-warning"
                disabled={solicitarAdiant13.isPending || !elegivel13.permitido}
                onClick={() => solicitarAdiant13.mutate({ feriasId: solicitacao.id })}
              >
                <Gift className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p className="text-xs">{elegivel13.explicacao}</p>
            </TooltipContent>
          </Tooltip>
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              aria-label="Cancelar"
              variant="ghost"
              size="icon"
              className="w-7 rounded-lg hover:bg-destructive/10 text-destructive"
              onClick={() => props.onCancelar(solicitacao.id)}
            >
              <Ban className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p className="text-xs">Cancelar</p>
          </TooltipContent>
        </Tooltip>
      </div>

      <AssinarAvisoDialog open={assinarOpen} onOpenChange={setAssinarOpen} solicitacao={solicitacao} />
    </TooltipProvider>
  );
}
