// Kiel by Night · Reiter des Storyteller-Bereichs. Szenen und Spielabend sind eigene Ansichten, gehören aber hierher:
// In der Kopfleiste steht dafür nur noch "Storyteller".
import { h } from "preact";
import { useRef } from "preact/hooks";
import { mount } from "../bridge.tsx";
import { S, go } from "../core.ts";
import { useScrollHints } from "../ui.tsx";

export type StTab = "map" | "scenes" | "play" | "private" | "group";
// [Kennung, Beschriftung, kurze Beschriftung der Seitenleiste, Ziel]
const TABS: [StTab, string, string, () => void][] = [
  ["map", "Beziehungskarte", "Beziehungskarte", () => go("st", { tab: "map" })], ["scenes", "Szenen", "Szenen", () => go("scenes")], ["play", "Spielabend", "Spielabend", () => go("play")],
  ["private", "Private Spielernotizen", "Spielernotizen", () => go("st", { tab: "private" })], ["group", "Gruppe", "Gruppe", () => go("st", { tab: "group" })]];
export const ST_VIEWS = new Set(["st", "scenes", "play"]);
// Aktiver Reiter zur Ansicht
const activeTab = () => S.view === "scenes" || S.view === "play" ? S.view : S.view === "st" ? S.arg?.tab || "map" : null;

// Am Desktop: die Storyteller-Bereiche als eigene Einträge in der Seitenleiste (CSS zeigt sie nur dort)
export const StSubnav = () => { const cur = activeTab(); return <>{TABS.map(([k, label, short, open]) => <button key={k} type="button" data-sub={k} title={label} aria-current={cur === k ? "page" : undefined} onClick={open}>{short}</button>)}</>; };
export function StTabs({ active }: { active: StTab }) {
  const ref = useRef<HTMLDivElement>(null); useScrollHints(ref);
  return <div class="toggle wrap st-tabs" role="group" aria-label="Storyteller-Bereich" ref={ref}>{TABS.map(([k, label, , open]) => <button key={k} type="button" aria-pressed={active === k} onClick={open}>{label}</button>)}</div>;
}
// Übergang für noch nicht umgestellte Bereiche
export const stTabs = (active: StTab) => mount(h(StTabs, { active }));
