// Kiel by Night · Aussehen der Karten: Symbol = Art des Wesens, Farbe = Zugehörigkeit (Sekte)
// Bis 1.16.1 war es umgekehrt (Form je Sekte, Farbe je Wesen). Symbole und Umrisse stehen in glyphs.ts in umschaltbaren Stilen;
// hier stehen Zuordnung Art → Symbol, Sektenfarben und die Darstellung der Knoten und Kanten in Cytoscape.
import type cytoscape from "cytoscape";
import { STYLES, framePolygon, nodeFaceUri } from "./glyphs.ts";
import { tok } from "./lib.ts";

const GLYPH_ALIAS: Record<string, string> = { Kine: "Sterblicher", Ghul: "Ghoul", "": "unbekannt", "Ohne NPC-Eintrag": "unbekannt" };
// alte Schreibweise abfangen
export const normType = (t: string | null | undefined): string => (t === "Ghul" ? "Ghoul" : (t || ""));
export const glyphKey = (type: string): string => { const t = normType(type), k = GLYPH_ALIAS[t] || t; return STYLES.spritzer.g[k] ? k : "sonst"; };
export const typeName = (t: string): string => normType(t) || "ohne Typ";
// Farbe je Sekte (Zugehörigkeit). Ohne Sekte grau.
export const SEKTEN = ["Camarilla", "Anarch", "Sabbat", "Unabhängig", "Second Inquisition"];
const SECT_TOK: Record<string, string> = { Camarilla: "--slate", Anarch: "--rust", Sabbat: "--blood", "Unabhängig": "--teal", "Second Inquisition": "--plum" };
export const normSect = (s: string | null | undefined): string => { const k = String(s || "").trim().replace("Unabhaengig", "Unabhängig"); return SEKTEN.includes(k) ? k : ""; };
export const sectColor = (s: string): string => tok(SECT_TOK[normSect(s)] || "--grey");
// schwarz oder weiß, je nach Helligkeit der Fläche
export function inkOn(color: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(color); if (!m) return "#fff";
  const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) > .35 ? "#1a1a1a" : "#fff";
}
// Rand: die Farbe der Fläche, stark abgedunkelt
export function darken(color: string, k = .38): string {
  const m = /^#([0-9a-f]{6})$/i.exec(color); if (!m) return color;
  const n = parseInt(m[1], 16), f = (v: number) => Math.round(v * k).toString(16).padStart(2, "0");
  return "#" + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
}

// Inhalt der Legende: gemeinsam für die Anzeige und das Bild zum Herunterladen
export const LEGEND_TYPES = ["Kindred", "Ghoul", "Sterblicher", "Ort", "Organisation", "Wight", "Geist", "Werwolf", "Gegenstand", "unbekannt"];
export const legendName = (k: string): string => k === "unbekannt" ? "ohne Typ" : k;

const NODE_SIZE = 44; // alle Knoten gleich groß
const FONT = "Alegreya Sans, system-ui, sans-serif";
export function cyStyle(): cytoscape.StylesheetJson {
  const ink = tok("--ink"), paper = tok("--surface"), line = tok("--line2"), sea = tok("--sea"), muted = tok("--muted");
  const face = (e: cytoscape.NodeSingular) => {
    const fill = sectColor(e.data("sect"));
    return nodeFaceUri({ type: glyphKey(e.data("type")), fill, ink: inkOn(fill), edge: darken(fill), pc: !!e.data("pc"), dead: !!e.data("dead"), sel: e.selected(), inkTheme: ink, sea });
  };
  return [
    { selector: "node", style: { "background-color": (e: cytoscape.NodeSingular) => sectColor(e.data("sect")), "background-opacity": 0, "shape": "polygon", "shape-polygon-points": framePolygon(), "label": "data(label)", "font-size": 12.5, "color": ink, "text-valign": "bottom", "text-margin-y": 3,
      "background-image": face, "background-fit": "contain", "background-clip": "none", "bounds-expansion": 0,
      "width": NODE_SIZE, "height": NODE_SIZE, "text-wrap": "ellipsis", "text-max-width": 162, "font-family": FONT,
      "text-background-color": paper, "text-background-opacity": .75, "text-background-padding": 1, "border-width": 0 } },
    { selector: "node[?dead]", style: { "opacity": .62 } },
    { selector: "edge", style: { "width": 1.1, "line-color": line, "curve-style": "bezier", "target-arrow-shape": "triangle", "target-arrow-color": line, "arrow-scale": .7, "opacity": .8,
      "label": "data(label)", "font-size": 8, "color": muted, "text-rotation": "autorotate", "text-background-color": paper, "text-background-opacity": .85, "text-background-padding": 1.5,
      "text-wrap": "ellipsis", "text-max-width": 110, "min-zoomed-font-size": 7 } },
    { selector: "edge[dir = 'undirected']", style: { "target-arrow-shape": "none" } },
    { selector: "edge[dir = 'mutual']", style: { "source-arrow-shape": "triangle", "source-arrow-color": line } },
    { selector: ".faded", style: { "opacity": .1 } },
    { selector: "edge.hl", style: { "label": "data(label)", "font-size": 9, "color": ink, "text-rotation": "autorotate", "text-background-color": paper, "text-background-opacity": .9, "text-background-padding": 2,
      "line-color": sea, "target-arrow-color": sea, "source-arrow-color": sea, "width": 2, "opacity": 1, "text-wrap": "ellipsis", "text-max-width": 160, "min-zoomed-font-size": 0 } },
    { selector: "node.link-src", style: { "underlay-color": sea, "underlay-opacity": .45, "underlay-padding": 9 } },
    { selector: ".hide", style: { "display": "none" } },
  ] as unknown as cytoscape.StylesheetJson;   // die mitgelieferten Typen kennen einige gültige Werte nicht
}
// Cytoscape misst Beschriftungen beim ersten Zeichnen und merkt sich die Breite. Deshalb vorher auf die Schrift warten, höchstens eine Sekunde.
export const fontReady = (): Promise<unknown> => Promise.race([document.fonts.load('12.5px "Alegreya Sans"').catch(() => {}), new Promise(r => setTimeout(r, 1000))]);
