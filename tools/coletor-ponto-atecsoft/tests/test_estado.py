import io
import json
import os
import sys
import tempfile
from unittest import mock
from unittest import TestCase

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import coletor  # noqa: E402


class EstadoLocal(TestCase):
    def setUp(self):
        self.pasta = tempfile.TemporaryDirectory()
        self.caminho = os.path.join(self.pasta.name, 'estado.json')

    def tearDown(self):
        self.pasta.cleanup()

    def ler(self):
        with open(self.caminho, 'r', encoding='utf-8') as arquivo:
            return json.load(arquivo)

    def test_sucesso_grava_hora_e_zera_tentativas(self):
        coletor.gravar_estado({'tentativas': 4, 'ultimo_erro': 'HTTP 401'}, self.caminho)
        devolvido = coletor.registrar_sucesso(self.caminho)
        estado = self.ler()
        self.assertEqual(devolvido, estado['ultimo_sucesso'])
        self.assertIsNone(estado['ultimo_erro'])
        self.assertEqual(estado['tentativas'], 0)
        self.assertTrue(estado['ultimo_sucesso'])
        self.assertEqual(estado['versao'], coletor.VERSAO)

    def test_falha_conta_tentativas_e_preserva_ultimo_sucesso(self):
        coletor.gravar_estado({'ultimo_sucesso': '2026-12-01T08:00:00', 'tentativas': 2}, self.caminho)
        coletor.registrar_falha(coletor.ErroRecusaServidor('servidor recusou o envio: HTTP 401'), self.caminho)
        estado = self.ler()
        self.assertEqual(estado['tentativas'], 3)
        self.assertEqual(estado['ultimo_sucesso'], '2026-12-01T08:00:00')
        self.assertIn('ErroRecusaServidor', estado['ultimo_erro'])
        self.assertIn('HTTP 401', estado['ultimo_erro'])

    def test_estado_nao_guarda_token_nem_senha(self):
        coletor.registrar_falha(coletor.ErroSemResposta('sem resposta do servidor'), self.caminho)
        with open(self.caminho, 'r', encoding='utf-8') as arquivo:
            bruto = arquivo.read()
        for proibido in ('token', 'senha', 'password', 'dpapi'):
            self.assertNotIn(proibido, bruto.lower())

    def test_arquivo_ilegivel_devolve_estado_vazio(self):
        with open(self.caminho, 'w', encoding='utf-8') as arquivo:
            arquivo.write('{ isso nao e json')
        self.assertEqual(coletor.ler_estado(self.caminho), {})
        self.assertEqual(coletor.ler_estado(os.path.join(self.pasta.name, 'nao-existe.json')), {})

    def test_codigo_de_saida_diferencia_a_classe_do_erro(self):
        self.assertEqual(coletor.codigo_de_saida(coletor.ErroRecusaServidor('x')), 2)
        self.assertEqual(coletor.codigo_de_saida(coletor.ErroSemResposta('x')), 3)
        self.assertEqual(coletor.codigo_de_saida(RuntimeError('x')), 1)
        self.assertEqual(coletor.codigo_de_saida(coletor.ErroRecusaServidor('x')), coletor.CODIGO_RECUSA_SERVIDOR)


class CodigoDeSaidaDoAgendador(TestCase):
    def setUp(self):
        self.pasta = tempfile.TemporaryDirectory()
        self.caminho = os.path.join(self.pasta.name, 'estado.json')
        self.trava = mock.Mock()

    def tearDown(self):
        self.pasta.cleanup()

    def rodar(self, erro):
        with mock.patch.object(coletor, 'ARQ_ESTADO', self.caminho), \
             mock.patch.object(coletor, 'preparar_log'), \
             mock.patch.object(coletor, 'instancia_unica', return_value=self.trava), \
             mock.patch.object(coletor, 'executar', side_effect=erro):
            return coletor.main([])

    def test_recusa_de_servidor_sai_com_2_e_grava_estado(self):
        codigo = self.rodar(coletor.ErroRecusaServidor('servidor recusou o envio: HTTP 401'))
        self.assertEqual(codigo, coletor.CODIGO_RECUSA_SERVIDOR)
        with open(self.caminho, 'r', encoding='utf-8') as arquivo:
            estado = json.load(arquivo)
        self.assertEqual(estado['tentativas'], 1)
        self.assertIn('HTTP 401', estado['ultimo_erro'])

    def test_rede_fora_sai_com_3(self):
        codigo = self.rodar(coletor.ErroSemResposta('sem resposta do servidor'))
        self.assertEqual(codigo, coletor.CODIGO_SEM_RESPOSTA)

    def test_falha_generica_continua_saindo_com_1(self):
        codigo = self.rodar(RuntimeError('config.json ausente'))
        self.assertEqual(codigo, coletor.CODIGO_FALHA)
        self.trava.close.assert_called_once()

    def test_falha_ao_gravar_estado_nao_mascara_envio_aceito(self):
        with mock.patch.object(coletor, 'ARQ_ESTADO', self.caminho), \
             mock.patch.object(coletor, 'preparar_log'), \
             mock.patch.object(coletor, 'instancia_unica', return_value=self.trava), \
             mock.patch.object(coletor, 'executar'), \
             mock.patch.object(coletor, 'registrar_sucesso', side_effect=OSError('disco cheio')):
            self.assertEqual(coletor.main([]), coletor.CODIGO_OK)

    def test_estado_ilegivel_nao_derruba_o_coletor(self):
        with open(self.caminho, 'w', encoding='utf-8') as arquivo:
            arquivo.write('nao e json')
        codigo = self.rodar(RuntimeError('qualquer'))
        self.assertEqual(codigo, coletor.CODIGO_FALHA)
        with open(self.caminho, 'r', encoding='utf-8') as arquivo:
            self.assertEqual(json.load(arquivo)['tentativas'], 1)