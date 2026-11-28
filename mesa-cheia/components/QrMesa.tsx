import QRCode from "qrcode";
import { urlBase } from "@/lib/url";
import { tokenDaMesa } from "@/lib/hash";
import { RESTAURANTE_DEMO_ID } from "@/lib/dominio";

/** O mesmo QR impresso no display da mesa, na tela, para a demo. Server component: SVG pronto. */
export async function QrMesa({ mesa = 7 }: { mesa?: number }) {
  const url = `${await urlBase()}/q/${tokenDaMesa(RESTAURANTE_DEMO_ID, mesa)}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
  return (
    <div className="qr-mesa">
      <div className="qr-imagem" role="img" aria-label={`QR code do check-in da mesa ${mesa}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <span className="legenda">display da mesa {mesa}</span>
      <a className="legenda" href={url} target="_blank" rel="noreferrer">
        abrir o check-in neste aparelho →
      </a>
    </div>
  );
}
