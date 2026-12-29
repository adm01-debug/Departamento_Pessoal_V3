import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { pontoOfflineService, type OfflineRegistro } from '@/services/pontoOfflineService';

const TIPO: Record<OfflineRegistro['tipo'], string> = {
  entrada: 'Entrada',
  saida_almoco: 'Saída para o almoço',
  retorno_almoco: 'Retorno do almoço',
  saida: 'Saída',
};

/**
 * Batidas que o servidor recusou por permissão. Ficam à vista até quem pode
 * registrar entrar neste aparelho. Sem nome: o quiosque é de todos.
 */
export function BatidasRecusadas() {
  const [recusadas, setRecusadas] = useState<OfflineRegistro[]>([]);

  useEffect(() => {
    let vivo = true;
    const ler = () => void pontoOfflineService.getRecusadas().then((r) => vivo && setRecusadas(r));
    ler();
    window.addEventListener('ponto-offline-updated', ler);
    return () => {
      vivo = false;
      window.removeEventListener('ponto-offline-updated', ler);
    };
  }, []);

  if (recusadas.length === 0) return null;
  return (
    <Alert variant="destructive" className="mb-4 text-left" data-testid="batidas-recusadas">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>
        {recusadas.length === 1
          ? '1 batida guardada neste aparelho ainda não foi aceita'
          : `${recusadas.length} batidas guardadas neste aparelho ainda não foram aceitas`}
      </AlertTitle>
      <AlertDescription className="space-y-2">
        <ul className="list-disc pl-4">
          {recusadas.map((r) => (
            <li key={r.id}>
              {TIPO[r.tipo]} de {new Date(r.timestamp).toLocaleString('pt-BR')}: {r.recusa?.motivo}
            </li>
          ))}
        </ul>
        <p>Continuam guardadas. Para enviar, a própria pessoa, o RH ou o gestor precisa entrar neste aparelho.</p>
      </AlertDescription>
    </Alert>
  );
}
