// Merge-Tor: jeder rote Teillauf muss den Gesamtlauf rot machen. Aufruf: node tests/gate_test.mjs
import assert from "node:assert/strict";
import { gateProblems } from "./uat/gate.mjs";
let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const ok = () => ({ version: { name: "version", code: 0, out: "" }, types: { name: "typen", code: 0, out: "" }, dbTypes: { name: "dbtypen", code: 0, out: "" }, rls: { name: "rls", code: 0, out: "OK x\n\nUAT total=406 pass=406 fail=0 | " }, fn: { name: "function", code: 0, out: "SUMMARY total=40 pass=40 fail=0" }, ui: [{ name: "ui 1/2", code: 0 }, { name: "ui 2/2", code: 0 }], uiFail: 0, uiMissing: 0 });
T("alles grün: keine Gründe", () => assert.deepEqual(gateProblems(ok()), []));
T("Versionstest rot (Exit 1) macht rot", () => { const r = ok(); r.version.code = 1; assert.match(gateProblems(r).join(), /version/); });
T("Typprüfung oder veraltete Datenbanktypen machen rot", () => { let r = ok(); r.types.code = 2; assert.match(gateProblems(r).join(), /Typprüfung/); r = ok(); r.dbTypes.code = 1; assert.match(gateProblems(r).join(), /Datenbanktypen/); });
T("Rechte: fail > 0 trotz Exit 0 macht rot", () => { const r = ok(); r.rls.out = "UAT total=406 pass=400 fail=6"; assert.match(gateProblems(r).join(), /rls: 6 rot/); });
T("Rechte: Migration-ERR-Zeile macht rot", () => { const r = ok(); r.rls.out = "ERR 0001.sql: boom\nUAT total=1 pass=1 fail=0"; assert.match(gateProblems(r).join(), /ERR/); });
T("Rechte: fehlende Zusammenfassung macht rot", () => { const r = ok(); r.rls.out = "irgendwas"; assert.match(gateProblems(r).join(), /rls/); });
T("Function: Exit 1 oder fail > 0 macht rot", () => { let r = ok(); r.fn.code = 1; assert.match(gateProblems(r).join(), /function/); r = ok(); r.fn.out = "SUMMARY total=40 pass=39 fail=1"; assert.match(gateProblems(r).join(), /function: 1 rot/); });
T("Browser: abgestürzter Shard, rote Fälle, fehlende Ergebnisse machen rot", () => { let r = ok(); r.ui[1].code = 1; assert.match(gateProblems(r).join(), /ui 2\/2/); r = ok(); r.uiFail = 2; assert.match(gateProblems(r).join(), /ui: 2 rot/); r = ok(); r.uiMissing = -1; assert.match(gateProblems(r).join(), /Ergebnisdatei/); });
T("roter Einzeltest (Exit 1) macht rot", () => { const r = ok(); r.units = [{ name: "unit xp_test.mjs", code: 1 }]; assert.match(gateProblems(r).join(), /xp_test/); });
T("fehlender Teillauf macht rot", () => assert.ok(gateProblems({}).length >= 3));
console.log(`GATE total=${n}, pass=${n}, fail=0`);
