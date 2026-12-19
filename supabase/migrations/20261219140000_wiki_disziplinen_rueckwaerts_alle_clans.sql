-- Wiki: Disziplinen-Übersicht, Clan-Tabelle und Rückwärtstabelle auf alle 14 Clans erweitert.
-- Vorher wird der alte Stand als Version gesichert.
insert into wiki_page_versions (page_id, title, body, tags)
select id, title, body, tags from wiki_pages where id = 'abfa5b57-a927-4999-ac47-ed1f8ed97ef3';

update wiki_pages
set body =
  substr(body, 1, position('## Clans und Disziplinen (Charaktererschaffung, S. 152)' in body) - 1)
  || $new$## Clans und Disziplinen (Charaktererschaffung, S. 152 und weitere Bücher)

Jeder Clan hat drei Clan-Disciplines. Das Grundregelwerk S. 152 führt nur sieben Clans; die übrigen stammen aus Players Guide und Companion.

- **Brujah**: Celerity, Potence, Presence
- **Gangrel**: Animalism, Fortitude, Protean
- **Malkavian**: Auspex, Dominate, Obfuscate
- **Nosferatu**: Animalism, Obfuscate, Potence
- **Toreador**: Auspex, Celerity, Presence
- **Tremere**: Auspex, Dominate, Blood Sorcery
- **Ventrue**: Dominate, Fortitude, Presence
- **Banu Haqim**: Blood Sorcery, Celerity, Obfuscate (V5 Players Guide S. 17)
- **Hecata**: Auspex, Fortitude, Oblivion (V5 Players Guide S. 23)
- **Lasombra**: Dominate, Oblivion, Potence (V5 Players Guide S. 29)
- **Ministry**: Obfuscate, Presence, Protean (V5 Players Guide S. 35-36)
- **Ravnos**: Animalism, Obfuscate, Presence (V5 Companion S. 8)
- **Salubri**: Auspex, Dominate, Fortitude (V5 Companion S. 14)
- **Tzimisce**: Animalism, Dominate, Protean als Vicissitude (V5 Companion S. 18)
- **Caitiff**: keine (freie Wahl bei Erschaffung)
- **Thin-blooded**: Thin-Blood Alchemy statt Disciplines

## Rückwärtstabelle: Disziplin zu Clans (alle 14 Clans)

- **Animalism**: Gangrel, Nosferatu, Ravnos, Tzimisce
- **Auspex**: Malkavian, Toreador, Tremere, Hecata, Salubri
- **Blood Sorcery**: Tremere, Banu Haqim
- **Celerity**: Brujah, Toreador, Banu Haqim
- **Dominate**: Malkavian, Tremere, Ventrue, Lasombra, Salubri, Tzimisce
- **Fortitude**: Gangrel, Ventrue, Hecata, Salubri
- **Obfuscate**: Malkavian, Nosferatu, Banu Haqim, Ministry, Ravnos
- **Oblivion**: Hecata, Lasombra
- **Potence**: Brujah, Nosferatu, Lasombra
- **Presence**: Brujah, Toreador, Ventrue, Ministry, Ravnos
- **Protean**: Gangrel, Ministry, Tzimisce (als Vicissitude)

Gegenprobe: 14 Clans x 3 = 42 Einträge; die Liste ergibt 4+5+2+3+6+4+5+2+3+5+3 = 42.

$new$
  || substr(body, position('## Resonanz und Disziplinen (S. 226-227)' in body)),
  updated_at = now()
where id = 'abfa5b57-a927-4999-ac47-ed1f8ed97ef3'
  and position('## Clans und Disziplinen (Charaktererschaffung, S. 152)' in body) > 0
  and position('## Resonanz und Disziplinen (S. 226-227)' in body) > 0;
