// Merge-Tor: bewertet die Ergebnisse der Teilläufe von run_parallel.mjs. Gibt die Liste der Gründe zurück, warum der Gesamtlauf rot ist (leer = grün).
// Jeder Teillauf zählt: Exit-Code ungleich 0, fehlende Zusammenfassung oder fail > 0 machen den Lauf rot.
export function gateProblems({ version, gate, types, dbTypes, rls, fn, units = [], ui = [], uiFail = 0, uiMissing = 0 }) {
  const p = [];
  if (!version || version.code !== 0) p.push(`version: Exit ${version ? version.code : "fehlt"}`);
  if (!types || types.code !== 0) p.push(`Typprüfung: ${types ? "Exit " + types.code : "fehlt"}`);
  if (!dbTypes || dbTypes.code !== 0) p.push(`Datenbanktypen passen nicht zu den Migrationen: ${dbTypes ? "Exit " + dbTypes.code : "fehlt"}`);
  if (gate && gate.code !== 0) p.push(`gate: Exit ${gate.code}`);
  if (!rls || rls.code !== 0) p.push(`rls: Exit ${rls ? rls.code : "fehlt"}`);
  const rm = rls && /UAT total=(\d+) pass=(\d+) fail=(\d+)/.exec(rls.out || "");
  if (!rm) p.push("rls: keine Zusammenfassung");
  else if (Number(rm[3]) > 0 || Number(rm[1]) === 0) p.push(`rls: ${rm[3]} rot von ${rm[1]}`);
  if (rls && /^ERR /m.test(rls.out || "")) p.push("rls: Migration oder Vorbereitung fehlgeschlagen (ERR-Zeile)");
  if (!fn || fn.code !== 0) p.push(`function: Exit ${fn ? fn.code : "fehlt"}`);
  const fm = fn && /SUMMARY total=(\d+) pass=(\d+) fail=(\d+)/.exec(fn.out || "");
  if (!fm) p.push("function: keine Zusammenfassung");
  else if (Number(fm[3]) > 0 || Number(fm[1]) === 0) p.push(`function: ${fm[3]} rot von ${fm[1]}`);
  for (const u of units) if (u.code !== 0) p.push(`${u.name}: Exit ${u.code}`);
  for (const s of ui) if (s.code !== 0) p.push(`${s.name}: Exit ${s.code}`);
  if (uiFail) p.push(`ui: ${uiFail} rot`);
  if (uiMissing) p.push(`ui: ${uiMissing === -1 ? "Ergebnisdatei fehlt" : uiMissing + " nicht ausgeführt"}`);
  return p;
}
