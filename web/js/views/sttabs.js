// Kiel by Night · Reiter des Storyteller-Bereichs. Szenen und Spielabend sind eigene Ansichten, gehören aber hierher:
// In der Kopfleiste steht dafür nur noch "Storyteller".
import { h } from "../lib.js";
import { go } from "../core.js";

const TABS = [["map", "Beziehungskarte", () => go("st", { tab: "map" })], ["scenes", "Szenen", () => go("scenes")], ["play", "Spielabend", () => go("play")],
  ["private", "Private Spielernotizen", () => go("st", { tab: "private" })], ["group", "Gruppe", () => go("st", { tab: "group" })]];
export const ST_VIEWS = new Set(["st", "scenes", "play"]);
// Aktiver Reiter zur Ansicht (für die Seitenleiste der Board-Ansicht, seit 1.76.0)
export const stActive = (view, arg) => view === "scenes" ? "scenes" : view === "play" ? "play" : view === "st" ? ((arg && arg.tab) || "map") : null;
// Board-Ansicht am Desktop: die Storyteller-Bereiche als eigene Einträge in der Seitenleiste (CSS zeigt sie nur dort)
const SHORT = { map: "Beziehungskarte", scenes: "Szenen", play: "Spielabend", private: "Spielernotizen", group: "Gruppe" };
export function stSubnav(view, arg) {
  const cur = stActive(view, arg);
  return TABS.map(([k, l, open]) => h("button", { type: "button", "data-sub": k, title: l, "aria-current": cur === k ? "page" : null, onclick: open }, SHORT[k]));
}
export function stTabs(active) {
  return h("div", { class: "toggle wrap st-tabs", role: "group", "aria-label": "Storyteller-Bereich" },
    ...TABS.map(([k, l, open]) => h("button", { type: "button", "aria-pressed": String(active === k), onclick: open }, l)));
}
