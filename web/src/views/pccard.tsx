// Kiel by Night · Charakterkarte (Übersicht und Bereich Charaktere) und Porträt
import type { JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import { S, go, isHidden, personName } from "../core.ts";
import type { Character } from "../core.ts";
import { counts } from "../quick_logic.ts";
import { healthMax, imageUrl, normSheet, willMax } from "../sheet.ts";
import { StBadge } from "../ui.tsx";

// Bild aus dem Bereich Dokumente. Fehlt die Datei, bleibt der Platz leer.
export function StoredImage({ path, class: cls }: { path: string | null | undefined; class: string }) {
  const [src, setSrc] = useState<string | null>(null), [shown, setShown] = useState(false);
  useEffect(() => {
    setSrc(null); setShown(false); if (!path) return; let gone = false;
    imageUrl(path).then(u => { if (!gone) setSrc(u); }); return () => { gone = true; };
  }, [path]);
  return src ? <img class={cls} alt="" src={src} hidden={!shown} onLoad={() => setShown(true)} onError={() => setSrc(null)} /> : null;
}

// Kästchenreihe nur zum Ansehen
export const Boxes = ({ n, cls, ...rest }: JSX.IntrinsicElements["span"] & { n: number; cls: (i: number) => string }) => <span class="boxes" {...rest}>{Array.from({ length: n }, (_, i) => <span key={i} class={cls(i)} />)}</span>;
export const damageClass = (track: number[]) => (i: number) => { const v = track[i] | 0; return v ? "s" + v : ""; };

export function PcCard({ c }: { c: Character }) {
  const sh = normSheet(c.sheet), hmax = healthMax(sh), wmax = willMax(sh);
  const free = (track: number[], max: number) => { const k = counts(track, max); return max - k.agg - k.sup; };
  return <button class="pc" type="button" onClick={() => go("chars", { id: c.id })}>
    <span class="eyebrow">{[c.clan || "Clan offen", c.owner_id ? personName(c.owner_id) : "ohne Spieler"].join(" · ")}
      {isHidden(c) && <>{" "}<StBadge data-hidden-badge="1">{S.isST ? "ausgeblendet" : "für andere ausgeblendet"}</StBadge></>}</span>
    <div class="pc-title"><StoredImage path={sh.portrait?.path} class="avatar" /><h3>{c.name || "Unbenannt"}</h3></div>
    <div class="row" style="gap:16px">
      <div><div class="eyebrow">Hunger</div><Boxes n={5} cls={i => i < sh.hunger ? "hunger" : ""} /></div>
      <div><div class="eyebrow" title={"Health " + free(sh.health, hmax) + " von " + hmax}>Health</div><Boxes n={hmax} cls={damageClass(sh.health)} /></div>
      {wmax ? <div><div class="eyebrow" title={"Willpower " + free(sh.wp, wmax) + " von " + wmax}>Willpower</div><Boxes n={wmax} cls={damageClass(sh.wp)} /></div> : null}
    </div></button>;
}
