import QRCode from "qrcode";
import { headers } from "next/headers";
import { CopiarTelefone } from "./CopiarTelefone";

/**
 * Para a banca: o QR abre no celular de quem assiste a oferta que um cliente de teste
 * recebeu. Quem escaneia garante a mesa, e o salão abre a comanda com o telefone dele.
 * Server component: o SVG sai pronto do servidor, sem biblioteca no navegador.
 */
export async function QrOferta({ token, telefone, nome }: { token: string; telefone: string; nome: string }) {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const url = `${protocolo}://${host}/oferta/${token}`;
  // Preto no branco, com margem: lê em qualquer câmera, mesmo com a tela escura em volta.
  const svg = await QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
  return (
    <section className="cartao-painel qr-oferta" aria-labelledby="t-qr">
      <div className="qr-imagem" role="img" aria-label="QR code da oferta" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="qr-texto">
        <h2 id="t-qr">Escaneie e garanta a mesa</h2>
        <ol>
          <li>
            Abra a câmera e escaneie: é a oferta que <b>{nome}</b> recebeu no iFood. Toque em “Garantir minha mesa”.
          </li>
          <li>
            No <a href="/salao">salão</a>, abra a comanda com este celular:{" "}
            <span className="telefone-linha">
              <span className="telefone">{telefone}</span>
              <CopiarTelefone telefone={telefone} />
            </span>
          </li>
          <li>Em “Comandas”, toque na mesa e feche a conta. O painel conta o resgate.</li>
        </ol>
        <a className="legenda" href={url} target="_blank" rel="noreferrer">
          abrir a oferta neste aparelho →
        </a>
      </div>
    </section>
  );
}
