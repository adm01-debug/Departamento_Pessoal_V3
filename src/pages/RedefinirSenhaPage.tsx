import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { authService } from '@/services/authService';
import { safeErrorMessage } from '@/utils/safeError';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

/**
 * seguranca--0052: tela que finaliza a recuperação de senha.
 *
 * O link do e-mail traz a sessão de recuperação no fragmento da URL
 * (`#access_token=...&type=recovery`), que o supabase-js consome sozinho ao
 * montar o cliente. Sem esta tela o usuário caía no `/login` já autenticado,
 * sem campo para trocar a senha.
 */
export default function RedefinirSenhaPage() {
  const navigate = useNavigate();
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [verificando, setVerificando] = useState(true);
  const [sessaoValida, setSessaoValida] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    const conferir = async () => {
      const { data } = await supabase.auth.getSession();
      if (!ativo) return;
      setSessaoValida(!!data.session);
      setVerificando(false);
    };
    void conferir();
    const { data: sub } = supabase.auth.onAuthStateChange((evento, sessao) => {
      if (!ativo) return;
      if (evento === 'PASSWORD_RECOVERY' || sessao) {
        setSessaoValida(!!sessao);
        setVerificando(false);
      }
    });
    return () => {
      ativo = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (senha !== confirmacao) {
      toast.error('As duas senhas precisam ser iguais.');
      return;
    }
    setSalvando(true);
    try {
      const resultado = await authService.resetPassword(senha);
      if (resultado.warnings?.length) toast.warning(resultado.warnings.join(' '));
      toast.success('Senha alterada. Entre com a nova senha.');
      await supabase.auth.signOut();
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(safeErrorMessage(err, 'Não foi possível alterar a senha.'));
    } finally {
      setSalvando(false);
    }
  };

  if (verificando) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!sessaoValida) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Link expirado</CardTitle>
            <CardDescription>
              Este link de recuperação não é mais válido. Peça um novo na tela de login.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" onClick={() => navigate('/login', { replace: true })}>
              Voltar para o login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Definir nova senha</CardTitle>
          <CardDescription>Escolha a senha que você vai usar daqui em diante.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={salvar}>
            <div className="space-y-2">
              <Label htmlFor="nova-senha">Nova senha</Label>
              <Input
                id="nova-senha"
                type="password"
                autoComplete="new-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmar-senha">Repita a nova senha</Label>
              <Input
                id="confirmar-senha"
                type="password"
                autoComplete="new-password"
                value={confirmacao}
                onChange={(e) => setConfirmacao(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={salvando}>
              {salvando ? 'Salvando...' : 'Salvar nova senha'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
