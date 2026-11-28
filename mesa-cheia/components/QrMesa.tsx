import QRCode from "qrcode";
import { urlBase } from "@/lib/url";
import { tokenDaMesa } from "@/lib/hash";
import { RESTAURANTE_DEMO_ID } from "@/lib/dominio";

/**
 * Para a banca: o mesmo QR impresso no display da mesa, na tela. Quem escaneia faz check-in na
 * mesa e a comanda aparece no salão sozinha. Server component: o SVG sai pronto do servidor.
 */
export async function QrMesa({ mesa = 7 }: { mesa?: number }) {
  const url = `${await urlBase()}/q/${tokenDaMesa(RESTAURANTE_DEMO_ID, mesa)}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
  return (
    <section className="cartao-painel qr-oferta" aria-labelledby="t-qr-mesa">
      <div className="qr-imagem" role="img" aria-label={`QR code do check-in da mesa ${mesa}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="qr-texto">
        <h2 id="t-qr-mesa">Check-in na mesa {mesa}</h2>
        <ol>
          <li>Escaneie: é o QR impresso no display da mesa {mesa}. Escolha um cliente de teste e toque nele.</li>
          <li>
            Abra o <a href="/salao">salão</a> em “Comandas”: a mesa {mesa} aparece sozinha em até 5 segundos, com o selo “check-in
            pelo app”.
          </li>
          <li>Toque na mesa, digite a conta e feche. O painel conta o check-in e o cupom honrado.</li>
        </ol>
        <a className="legenda" href={url} target="_blank" rel="noreferrer">
          abrir o check-in neste aparelho →
        </a>
      </div>
    </section>
  );
}
