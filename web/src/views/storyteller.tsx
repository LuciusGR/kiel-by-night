// Kiel by Night · Storyteller-Bereich: ST-Karte (stmap.tsx), private Spielernotizen (stprivate.tsx), Gruppe mit Konten (stgroup.tsx) und Sicherung (stbackup.tsx)
import { S } from "../core.ts";
import { Head, registerPage } from "../ui.tsx";
import { StGroup } from "./stgroup.tsx";
import { StMap } from "./stmap.tsx";
import { StPrivate } from "./stprivate.tsx";
import { StTabs } from "./sttabs.tsx";

const SUB = {
  map: "Nur für dich sichtbar: Figuren und Beziehungen der Chronik. Änderungen speichern sofort und gleichen sich mit dem Brain ab.",
  private: "Nur für dich sichtbar: die privaten Notizen der Spieler, zum Lesen, Ändern und Löschen.",
  group: "Nur für dich sichtbar: Mitglieder, Rollen, Konten und die Sicherung.",
};
registerPage("st", () => {
  if (!S.isST) return <div class="notice bad">Dieser Bereich ist nur für den Storyteller.</div>;
  const tab = S.arg?.tab === "private" || S.arg?.tab === "group" ? S.arg.tab : "map";
  return <><Head title="Storyteller" text={SUB[tab]}><StTabs active={tab} /></Head>
    <div>{tab === "private" ? <StPrivate /> : tab === "group" ? <StGroup /> : <StMap focus={S.arg?.focus ? String(S.arg.focus) : null} />}</div></>;
});
