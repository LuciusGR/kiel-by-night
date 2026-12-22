// Kiel by Night · Übergang (entfällt mit dem letzten umgestellten Bereich): Komponente in einem Bereich, der noch DOM-Knoten von Hand baut
import { render } from "preact";
import type { ComponentChild } from "preact";
import { onCleanup } from "./core.ts";

export function mount(node: ComponentChild): HTMLElement {
  const box = document.createElement("div"); box.style.display = "contents";
  render(node, box); onCleanup(() => render(null, box));
  return box;
}
