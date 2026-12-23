# Herkunft

Quelle: https://github.com/cloudflare/security-audit-skill (MIT), Ordner `skills/security-audit`, Stand Commit `ff8913ca900023b4b50b7d0db54fb9c321d7d29f` (17.12.2026).
Unverändert übernommen. Weggelassen: Tests (`*.test.*`), `delegate/` (startet fremde Agenten-Programme, hier nicht gebraucht) und `examples/`.
Aktualisieren: neuen Commit der Quelle prüfen (SkillSpector `--no-llm` und Durchsicht der `.cjs`), Ordner ersetzen, Commit hier eintragen.
Regeln im Projekt: Nicht gegen Produktion mit echten Daten testen. Keine Schlüssel, Lücken oder ST-Inhalte in PRs, Commits oder Actions-Protokolle schreiben. Der Schritt „dependency check“ sendet Paketnamen nach außen (OSV) und braucht Rolands Ja.
