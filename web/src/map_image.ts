// Kiel by Night · Karte als Bild herunterladen
import type cytoscape from "cytoscape";
import { framePolygon, nodeFaceUri } from "./glyphs.ts";
import { tok } from "./lib.ts";
import { LEGEND_TYPES, SEKTEN, darken, inkOn, legendName, sectColor } from "./map_look.ts";

type Item = { label: string; img?: HTMLImageElement; color?: string; w: number };
type LegendRow = { title: string; items: Item[]; titleW: number; lines: Item[][] };

// Download als Bild: ganze Karte (nicht nur der Ausschnitt) in doppelter Auflösung, Hintergrund passend zum Theme.
// Unten hängt ein Streifen mit der Legende (Symbol = Art, Farbe = Sekte), damit das Bild allein verständlich ist.
export async function mapPng(cy: cytoscape.Core): Promise<Blob> {
  const S = 2, bg = tok("--surface") || "#ffffff";
  const map = await cy.png({ output: "blob-promise", full: true, scale: S, bg });
  const bmp = await createImageBitmap(map);
  const ink = tok("--ink"), line = tok("--line2"), sea = tok("--sea"), grey = tok("--grey") || "#8a949a";
  const FONT = '"Alegreya Sans", system-ui, sans-serif', fs = 12 * S, icon = 20 * S, pad = 12 * S, lineH = 26 * S, gap = 16 * S, ig = 6 * S;
  // Symbole als Bild laden (gleiche Flächen wie auf der Karte, in Grau, weil die Art zählt und nicht die Sekte)
  const typeImgs = await Promise.all(LEGEND_TYPES.map(async k => {
    const img = new Image(); img.src = nodeFaceUri({ type: k, fill: grey, ink: inkOn(grey), edge: darken(grey), pc: false, dead: false, sel: false, inkTheme: ink, sea });
    await img.decode(); return img;
  }));
  const rows: LegendRow[] = [
    { title: "Symbol = Art:", titleW: 0, lines: [[]], items: LEGEND_TYPES.map((k, i) => ({ label: legendName(k), img: typeImgs[i], w: 0 })) },
    { title: "Farbe = Sekte:", titleW: 0, lines: [[]], items: [...SEKTEN, ""].map(s => ({ label: s || "ohne Sekte", color: sectColor(s), w: 0 })) },
  ];
  const W = Math.max(bmp.width, 480 * S), maxX = W - pad;
  const mc = document.createElement("canvas").getContext("2d")!;
  const measure = (txt: string, bold: boolean) => { mc.font = (bold ? "bold " : "") + fs + "px " + FONT; return mc.measureText(txt).width; };
  // Zeilenumbruch je Reihe: Titel nur in der ersten Zeile, Folgezeilen rücken darunter ein
  let lines = 0;
  for (const r of rows) {
    r.titleW = measure(r.title, true) + gap / 2;
    let x = pad + r.titleW;
    for (const it of r.items) {
      it.w = icon + ig + measure(it.label, false);
      if (x + it.w > maxX && r.lines[r.lines.length - 1].length) { r.lines.push([]); x = pad + r.titleW; }
      r.lines[r.lines.length - 1].push(it); x += it.w + gap;
    }
    lines += r.lines.length;
  }
  const legendH = pad * 2 + lines * lineH;
  const c = document.createElement("canvas"); c.width = W; c.height = bmp.height + legendH;
  const g = c.getContext("2d")!;
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, Math.round((W - bmp.width) / 2), 0);
  g.strokeStyle = line; g.lineWidth = S; g.beginPath(); g.moveTo(pad, bmp.height + S / 2); g.lineTo(W - pad, bmp.height + S / 2); g.stroke();
  g.textBaseline = "middle";
  const pts = framePolygon().split(" ").map(Number);
  let y = bmp.height + pad;
  for (const r of rows) {
    r.lines.forEach((ln, li) => {
      const cy0 = y + lineH / 2;
      if (li === 0) { g.font = "bold " + fs + "px " + FONT; g.fillStyle = ink; g.fillText(r.title, pad, cy0); }
      let x = pad + r.titleW;
      for (const it of ln) {
        if (it.img) g.drawImage(it.img, x, cy0 - icon / 2, icon, icon);
        else { // Sektenfarbe im Umriss des aktuellen Symbolstils
          const fillC = it.color!, k = icon / 2 * .92;
          g.beginPath(); for (let i = 0; i < pts.length; i += 2) { const px = x + icon / 2 + pts[i] * k, py = cy0 + pts[i + 1] * k; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
          g.closePath(); g.fillStyle = fillC; g.fill(); g.strokeStyle = darken(fillC); g.lineWidth = S; g.stroke();
        }
        g.font = fs + "px " + FONT; g.fillStyle = ink; g.fillText(it.label, x + icon + ig, cy0);
        x += it.w + gap;
      }
      y += lineH;
    });
  }
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error("Bild leer")), "image/png"));
}
