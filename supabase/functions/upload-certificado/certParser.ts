// Etapa 211: lê emissor e validade de verdade do .pfx/.p12 — nunca aceitar o
// que o cliente afirma sobre o próprio certificado que está enviando.
//
// `node-forge` decifra o PKCS#12 com a mesma senha que o usuário informou (a
// MAC falha com senha errada — é a própria prova de que a senha abre o
// arquivo, antes de gravar qualquer coisa) e lê o certificado de dentro.
import forge from 'npm:node-forge@1.3.1';

export interface DadosCertificado {
  issuer: string;
  validFrom: string;
  validTo: string;
}

export function extrairDadosCertificado(arquivoBase64: string, senha: string): DadosCertificado {
  let asn1;
  try {
    const der = forge.util.decode64(arquivoBase64);
    asn1 = forge.asn1.fromDer(der);
  } catch {
    throw new Error('ARQUIVO_INVALIDO');
  }
  let p12;
  try {
    p12 = forge.pkcs12.pkcs12FromAsn1(asn1, senha);
  } catch {
    throw new Error('SENHA_INVALIDA');
  }
  const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
  const bag = certBags[forge.pki.oids.certBag]?.[0];
  if (!bag?.cert) throw new Error('CERTIFICADO_AUSENTE');
  const cert = bag.cert;
  const issuer = cert.issuer.attributes
    .map((a: { shortName?: string; name?: string; value: string }) => `${a.shortName ?? a.name}=${a.value}`)
    .join(', ');
  const paraISODate = (d: Date) => d.toISOString().slice(0, 10);
  return {
    issuer,
    validFrom: paraISODate(cert.validity.notBefore),
    validTo: paraISODate(cert.validity.notAfter),
  };
}
