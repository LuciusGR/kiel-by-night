-- Kiel by Night · UAT der Rechte (RLS/GRANT/Storage).
-- Läuft lokal mit `node run_rls.mjs` (PGlite mit Nachbau von auth/storage). NICHT gegen die echte Datenbank
-- ausführen: Das Skript legt Testkonten in auth.users an und wird von der Plattform zu Recht blockiert.
-- Alles läuft in EINER Transaktion und endet absichtlich mit einer Exception (Rollback).
-- Ergebnis steht in der Fehlermeldung "UAT total=… pass=… fail=…".
create temp table res(tid text, descr text, expect text, got text, pass boolean);

create function pg_temp.q(tid text, descr text, uid uuid, rl text, sql text, expect text) returns void language plpgsql as $f$
declare got text; n bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid::text, 'role', rl)::text, true);
  execute 'set local role ' || rl;
  begin
    if left(lower(sql), 6) = 'select' then execute sql into n; got := 'n=' || n;
    else execute sql; get diagnostics n = row_count; got := 'rows=' || n; end if;
  exception when others then got := 'err:' || sqlstate;
  end;
  execute 'reset role';
  insert into pg_temp.res values (tid, descr, expect, got,
    exists (select 1 from unnest(string_to_array(expect, '|')) e where got = e or (e = 'err' and got like 'err:%')));
end $f$;

do $uat$
declare
  st uuid := '11111111-1111-1111-1111-111111111111'; -- Platzhalter-ST für den lokalen Test
  p1 uuid := gen_random_uuid(); p2 uuid := gen_random_uuid(); nop uuid := gen_random_uuid();
  catpub uuid; catst uuid; pg_pub uuid; pg_st uuid; pg_p1 uuid; sn1 uuid; sn2 uuid;
  ch1 uuid; ch2 uuid; ch3 uuid; nA uuid; nB uuid; eAB uuid;
  nchars int; nprof int; nnodes int; ncatpub int;
  chr_run uuid; chr_draft uuid; chap_run uuid; chap_draft uuid; sc1 uuid;
  d_pub uuid; d_p1 uuid; d_hid uuid;
  rep text;
begin
  -- ---------- Fixtures (als postgres, werden zurückgerollt) ----------
  insert into auth.users(id, aud, role, email) values
    (p1, 'authenticated', 'authenticated', 'uat-p1@example.invalid'),
    (p2, 'authenticated', 'authenticated', 'uat-p2@example.invalid'),
    (nop, 'authenticated', 'authenticated', 'uat-noprofile@example.invalid');
  insert into public.profiles(id, display_name, role) values (p1, 'UAT P1', 'player'), (p2, 'UAT P2', 'player');
  update public.characters set owner_id = p1 where clan = 'Tremere';
  update public.characters set owner_id = p2 where clan = 'Ventrue';
  update public.characters set owner_id = null where clan = 'Malkavian';
  select id into ch1 from public.characters where clan = 'Tremere';
  select id into ch2 from public.characters where clan = 'Ventrue';
  select id into ch3 from public.characters where clan = 'Malkavian';
  select id into catpub from public.wiki_categories where name = 'Personen';
  select id into catst from public.wiki_categories where st_only limit 1;
  insert into public.wiki_pages(category_id, title, body, created_by, updated_by) values (catpub, 'UAT pub', 'x', st, st) returning id into pg_pub;
  insert into public.wiki_pages(category_id, title, body, created_by, updated_by) values (catst, 'UAT st', 'x', st, st) returning id into pg_st;
  insert into public.wiki_pages(category_id, title, body, created_by, updated_by) values (catpub, 'UAT p1', 'x', p1, p1) returning id into pg_p1;
  insert into public.session_notes(session_number, author_id, body) values (1, p1, 'n1') returning id into sn1;
  insert into public.session_notes(session_number, author_id, body) values (1, p2, 'n2') returning id into sn2;
  insert into public.private_notes(owner_id, title, body) values (p1, 'UAT pn1', 'b'), (p2, 'UAT pn2', 'b');
  insert into public.documents(title, storage_path, draft, uploader_id) values
    ('UAT draft', st::text || '/draft.pdf', true, st),
    ('UAT pub', st::text || '/pub.pdf', false, st),
    ('UAT p1doc', p1::text || '/own.pdf', false, p1),
    ('UAT hidden', st::text || '/hid.pdf', true, st);
  select id into d_pub from public.documents where title = 'UAT pub';
  select id into d_p1 from public.documents where title = 'UAT p1doc';
  select id into d_hid from public.documents where title = 'UAT hidden';
  insert into storage.objects(bucket_id, name) values
    ('documents', st::text || '/draft.pdf'), ('documents', st::text || '/pub.pdf'),
    ('documents', p1::text || '/own.pdf'), ('documents', p2::text || '/p2.pdf');
  insert into public.player_map_nodes(label) values ('UAT A') returning id into nA;
  insert into public.player_map_nodes(label) values ('UAT B') returning id into nB;
  insert into public.player_map_edges(from_node, to_node) values (nA, nB) returning id into eAB;
  insert into public.map_positions(scope, node_key, x, y) values ('player', 'uat-k', 1, 1), ('st', 'uat-s', 1, 1);
  insert into public.document_links(document_id, scope, node_key, label, created_by) values
    (d_pub, 'player', nA::text, 'UAT A', st), (d_pub, 'st', 'abc', 'UAT NPC', st), (d_hid, 'player', nB::text, 'UAT B', st), (d_p1, 'player', nB::text, 'UAT B', st);
  select count(*) into nchars from public.characters;
  select count(*) into nprof from public.profiles;
  select count(*) into nnodes from public.player_map_nodes;
  select count(*) into ncatpub from public.wiki_categories where not st_only;
  insert into public.chronicles(title, status) values ('UAT laufend', 'running') returning id into chr_run;
  insert into public.chronicles(title, status) values ('UAT Entwurf', 'draft') returning id into chr_draft;
  insert into public.chapters(chronicle_id, number, title) values (chr_run, 1, 'UAT K1') returning id into chap_run;
  insert into public.chapters(chronicle_id, number, title) values (chr_draft, 1, 'UAT K1 Entwurf') returning id into chap_draft;
  insert into public.session_info(session_number, chronicle_id, chapter_id, summary) values
    (9201, chr_run, chap_run, 'UAT Zusammenfassung'), (9202, chr_draft, chap_draft, 'UAT geheim'), (9203, null, null, 'UAT ohne Chronik');
  insert into public.scenes(session_number, position, title) values (9201, 1, 'UAT Szene 1') returning id into sc1;
  insert into public.scenes(session_number, position, title) values (9201, 2, 'UAT Szene 2');
  insert into public.scenes(position, title) values (1, 'UAT Vorrat Fix');
  insert into public.scene_npcs(scene_id, notion_id, name, motivation) values (sc1, 'abc', 'UAT NPC', 'Motiv');

  -- ---------- A: anonym ----------
  perform pg_temp.q('R01', 'anon liest characters', null, 'anon', 'select count(*) from public.characters', 'err');
  perform pg_temp.q('R02', 'anon liest profiles', null, 'anon', 'select count(*) from public.profiles', 'err');
  perform pg_temp.q('R03', 'anon liest brain_cache', null, 'anon', 'select count(*) from public.brain_cache', 'err');
  perform pg_temp.q('R04', 'anon legt Wiki-Kategorie an', null, 'anon', $x$insert into public.wiki_categories(name) values ('x')$x$, 'err');
  perform pg_temp.q('R05', 'ping() gibt es nicht mehr (anon)', null, 'anon', 'select count(*) from (select public.ping() as v) s where v is not null', 'err');
  perform pg_temp.q('R06', 'anon darf is_st() nicht', null, 'anon', 'select count(*) from (select public.is_st() as v) s where v is not null', 'err');
  perform pg_temp.q('R07', 'anon liest storage.objects', null, 'anon', 'select count(*) from storage.objects', 'n=0|err');
  perform pg_temp.q('R08', 'anon liest documents', null, 'anon', 'select count(*) from public.documents', 'err');
  perform pg_temp.q('R09', 'anon liest map_positions', null, 'anon', 'select count(*) from public.map_positions', 'err');

  -- ---------- B: angemeldet ohne Profil ----------
  perform pg_temp.q('R10', 'ohne Profil: characters', nop, 'authenticated', 'select count(*) from public.characters', 'n=0');
  perform pg_temp.q('R11', 'ohne Profil: profiles', nop, 'authenticated', 'select count(*) from public.profiles', 'n=0');
  perform pg_temp.q('R12', 'ohne Profil: sessions', nop, 'authenticated', 'select count(*) from public.sessions', 'n=0');
  perform pg_temp.q('R13', 'ohne Profil: wiki_categories', nop, 'authenticated', 'select count(*) from public.wiki_categories', 'n=0');
  perform pg_temp.q('R14', 'ohne Profil: wiki_pages', nop, 'authenticated', 'select count(*) from public.wiki_pages', 'n=0');
  perform pg_temp.q('R15', 'ohne Profil: documents', nop, 'authenticated', 'select count(*) from public.documents', 'n=0');
  perform pg_temp.q('R16', 'ohne Profil: player_map_nodes', nop, 'authenticated', 'select count(*) from public.player_map_nodes', 'n=0');
  perform pg_temp.q('R17', 'ohne Profil: map_positions', nop, 'authenticated', 'select count(*) from public.map_positions', 'n=0');
  perform pg_temp.q('R18', 'ohne Profil: brain_cache', nop, 'authenticated', 'select count(*) from public.brain_cache', 'n=0');
  perform pg_temp.q('R19', 'ohne Profil: private_notes', nop, 'authenticated', 'select count(*) from public.private_notes', 'n=0');
  perform pg_temp.q('R20', 'ohne Profil: session_notes', nop, 'authenticated', 'select count(*) from public.session_notes', 'n=0');
  perform pg_temp.q('R21', 'ohne Profil: storage.objects', nop, 'authenticated', $x$select count(*) from storage.objects where bucket_id = 'documents'$x$, 'n=0');
  perform pg_temp.q('R22', 'ohne Profil: Wiki-Kategorie anlegen', nop, 'authenticated', $x$insert into public.wiki_categories(name) values ('x')$x$, 'err');
  perform pg_temp.q('R23', 'ohne Profil: Karten-Knoten anlegen', nop, 'authenticated', $x$insert into public.player_map_nodes(label) values ('x')$x$, 'err');
  perform pg_temp.q('R24', 'ohne Profil: Session anlegen', nop, 'authenticated', 'insert into public.sessions(number) values (9100)', 'err');
  perform pg_temp.q('R25', 'ohne Profil: Position schreiben', nop, 'authenticated', $x$insert into public.map_positions(scope,node_key,x,y) values ('player','z',1,1)$x$, 'err');
  perform pg_temp.q('R26', 'ohne Profil: private Notiz', nop, 'authenticated', $x$insert into public.private_notes(title) values ('x')$x$, 'err');
  perform pg_temp.q('R27', 'ohne Profil: is_member() ist false', nop, 'authenticated', 'select count(*) from (select 1 where public.is_member()) s', 'n=0');
  perform pg_temp.q('R28', 'ohne Profil: Upload in eigenen Ordner', nop, 'authenticated', format($x$insert into storage.objects(bucket_id,name) values ('documents', %L)$x$, nop::text || '/x.pdf'), 'err');

  -- ---------- C: Spieler 1 ----------
  perform pg_temp.q('R30', 'Spieler: sieht keinen Bogen ohne zugeordnete Person (seit 1.48.0)', p1, 'authenticated', 'select count(*) from public.characters', 'n=' || (select count(*) from public.characters where owner_id is not null));
  perform pg_temp.q('R31', 'Spieler: eigenen Bogen ändern', p1, 'authenticated', format($x$update public.characters set sheet = '{"hunger":3}' where id = %L$x$, ch1), 'rows=1');
  perform pg_temp.q('R32', 'Spieler: fremden Bogen ändern', p1, 'authenticated', format($x$update public.characters set sheet = '{"hunger":9}' where id = %L$x$, ch2), 'rows=0');
  perform pg_temp.q('R33', 'Spieler: fremden Bogen übernehmen', p1, 'authenticated', format('update public.characters set owner_id = %L where id = %L', p1, ch2), 'rows=0');
  perform pg_temp.q('R34', 'Spieler: eigenen Bogen verschenken', p1, 'authenticated', format('update public.characters set owner_id = %L where id = %L', p2, ch1), 'err');
  perform pg_temp.q('R35', 'Spieler: Bogen anlegen', p1, 'authenticated', $x$insert into public.characters(name) values ('x')$x$, 'err');
  perform pg_temp.q('R36', 'Spieler: Bogen löschen', p1, 'authenticated', format('delete from public.characters where id = %L', ch1), 'rows=0');
  perform pg_temp.q('R37', 'Spieler: Bogen ohne Besitzer ändern', p1, 'authenticated', format($x$update public.characters set sheet = '{"x":1}' where id = %L$x$, ch3), 'rows=0');
  perform pg_temp.q('R40', 'Spieler: sieht alle Profile', p1, 'authenticated', 'select count(*) from public.profiles', 'n=' || nprof);
  perform pg_temp.q('R41', 'Spieler: eigenen Anzeigenamen ändern', p1, 'authenticated', format($x$update public.profiles set display_name = 'neu' where id = %L$x$, p1), 'rows=1');
  perform pg_temp.q('R42', 'Spieler: eigene Rolle auf st setzen', p1, 'authenticated', format($x$update public.profiles set role = 'st' where id = %L$x$, p1), 'err');
  perform pg_temp.q('R43', 'Spieler: fremden Anzeigenamen ändern', p1, 'authenticated', format($x$update public.profiles set display_name = 'x' where id = %L$x$, p2), 'rows=0');
  perform pg_temp.q('R44', 'Spieler: Profil anlegen', p1, 'authenticated', format($x$insert into public.profiles(id,display_name,role) values (%L,'x','st')$x$, gen_random_uuid()), 'err');
  perform pg_temp.q('R45', 'Spieler: Profil löschen (kein Recht, 0 Zeilen)', p1, 'authenticated', format('delete from public.profiles where id = %L', p2), 'rows=0');
  perform pg_temp.q('R50', 'Spieler: Session anlegen', p1, 'authenticated', $x$insert into public.sessions(number, title) values (9001, 'UAT')$x$, 'rows=1');
  perform pg_temp.q('R51', 'Spieler: Session ändern', p1, 'authenticated', $x$update public.sessions set title = 'UAT2' where number = 9001$x$, 'rows=1');
  perform pg_temp.q('R52', 'Spieler: Session löschen', p1, 'authenticated', 'delete from public.sessions where number = 9001', 'rows=0');
  perform pg_temp.q('R53', 'Spieler: Session Nummer 0', p1, 'authenticated', 'insert into public.sessions(number) values (0)', 'err');
  perform pg_temp.q('R55', 'Spieler: sieht alle Session-Notizen', p1, 'authenticated', 'select count(*) from public.session_notes where body in (''n1'',''n2'')', 'n=2');
  perform pg_temp.q('R56', 'Spieler: eigene Session-Notiz anlegen', p1, 'authenticated', $x$insert into public.session_notes(session_number, body) values (1, 'neu')$x$, 'rows=1');
  perform pg_temp.q('R57', 'Spieler: Session-Notiz als anderer', p1, 'authenticated', format($x$insert into public.session_notes(session_number, author_id, body) values (1, %L, 'fake')$x$, p2), 'err');
  perform pg_temp.q('R58', 'Spieler: eigene Session-Notiz ändern', p1, 'authenticated', format($x$update public.session_notes set body = 'e' where id = %L$x$, sn1), 'rows=1');
  perform pg_temp.q('R59', 'Spieler: fremde Session-Notiz ändern', p1, 'authenticated', format($x$update public.session_notes set body = 'e' where id = %L$x$, sn2), 'rows=0');
  perform pg_temp.q('R60', 'Spieler: fremde Session-Notiz löschen', p1, 'authenticated', format('delete from public.session_notes where id = %L', sn2), 'rows=0');
  perform pg_temp.q('R61', 'Spieler: eigene Session-Notiz löschen', p1, 'authenticated', format('delete from public.session_notes where id = %L', sn1), 'rows=1');
  perform pg_temp.q('R65', 'Spieler: sieht nur eigene private Notizen', p1, 'authenticated', $x$select count(*) from public.private_notes where title like 'UAT%'$x$, 'n=1');
  perform pg_temp.q('R66', 'Spieler: private Notiz für anderen', p1, 'authenticated', format($x$insert into public.private_notes(owner_id, title) values (%L, 'x')$x$, p2), 'err');
  perform pg_temp.q('R67', 'Spieler: fremde private Notiz ändern', p1, 'authenticated', $x$update public.private_notes set body = 'x' where title = 'UAT pn2'$x$, 'rows=0');
  perform pg_temp.q('R68', 'Spieler: fremde private Notiz löschen', p1, 'authenticated', $x$delete from public.private_notes where title = 'UAT pn2'$x$, 'rows=0');
  perform pg_temp.q('R69', 'Spieler: eigene private Notiz anlegen', p1, 'authenticated', $x$insert into public.private_notes(title) values ('UAT neu')$x$, 'rows=1');
  perform pg_temp.q('R70', 'Spieler: sieht keine ST-Kategorien', p1, 'authenticated', 'select count(*) from public.wiki_categories where st_only', 'n=0');
  perform pg_temp.q('R71', 'Spieler: sieht öffentliche Kategorien', p1, 'authenticated', 'select count(*) from public.wiki_categories', 'n=' || ncatpub);
  perform pg_temp.q('R72', 'Spieler: sieht nur Seiten aus sichtbaren Kategorien', p1, 'authenticated', $x$select count(*) from public.wiki_pages where title like 'UAT%'$x$, 'n=2');
  perform pg_temp.q('R73', 'Spieler: Seite in ST-Kategorie anlegen', p1, 'authenticated', format($x$insert into public.wiki_pages(category_id, title) values (%L, 'UAT x')$x$, catst), 'err');
  perform pg_temp.q('R74', 'Spieler: Seite in öffentlicher Kategorie anlegen', p1, 'authenticated', format($x$insert into public.wiki_pages(category_id, title) values (%L, 'UAT neu')$x$, catpub), 'rows=1');
  perform pg_temp.q('R75', 'Spieler: Seite mit fremdem Ersteller anlegen', p1, 'authenticated', format($x$insert into public.wiki_pages(category_id, title, created_by) values (%L, 'UAT y', %L)$x$, catpub, p2), 'err');
  perform pg_temp.q('R76', 'Spieler: fremde Seite bearbeiten', p1, 'authenticated', format($x$update public.wiki_pages set body = 'e' where id = %L$x$, pg_pub), 'rows=1');
  perform pg_temp.q('R77', 'Spieler: Ersteller umschreiben (Versuch)', p1, 'authenticated', format('update public.wiki_pages set created_by = %L where id = %L', p1, pg_pub), 'rows=1');
  perform pg_temp.q('R78', 'Ersteller blieb unverändert', p1, 'authenticated', format('select count(*) from public.wiki_pages where id = %L and created_by = %L', pg_pub, st), 'n=1');
  perform pg_temp.q('R79', 'Spieler: fremde Seite löschen', p1, 'authenticated', format('delete from public.wiki_pages where id = %L', pg_pub), 'rows=0');
  perform pg_temp.q('R80', 'Spieler: eigene Seite löschen', p1, 'authenticated', format('delete from public.wiki_pages where id = %L', pg_p1), 'rows=1');
  perform pg_temp.q('R81', 'Spieler: Seite in ST-Kategorie bearbeiten', p1, 'authenticated', format($x$update public.wiki_pages set body = 'e' where id = %L$x$, pg_st), 'rows=0');
  perform pg_temp.q('R82', 'Spieler: normale Kategorie anlegen', p1, 'authenticated', $x$insert into public.wiki_categories(name) values ('UAT Kat')$x$, 'rows=1');
  perform pg_temp.q('R83', 'Spieler: ST-Kategorie anlegen', p1, 'authenticated', $x$insert into public.wiki_categories(name, st_only) values ('UAT st', true)$x$, 'err');
  perform pg_temp.q('R84', 'Spieler: Kategorie umbenennen', p1, 'authenticated', $x$update public.wiki_categories set name = 'UAT Kat2' where name = 'UAT Kat'$x$, 'rows=0');
  perform pg_temp.q('R85', 'Spieler: Kategorie löschen', p1, 'authenticated', $x$delete from public.wiki_categories where name = 'UAT Kat'$x$, 'rows=0');
  perform pg_temp.q('R86', 'Spieler: Kategorie mit fremdem Ersteller', p1, 'authenticated', format($x$insert into public.wiki_categories(name, created_by) values ('UAT z', %L)$x$, p2), 'err');
  perform pg_temp.q('R90', 'Spieler: sieht keine Entwürfe', p1, 'authenticated', $x$select count(*) from public.documents where title like 'UAT%'$x$, 'n=2');
  perform pg_temp.q('R91', 'Spieler: Entwurf hochladen', p1, 'authenticated', format($x$insert into public.documents(title, storage_path, draft) values ('UAT d', %L, true)$x$, p1::text || '/d.pdf'), 'err');
  perform pg_temp.q('R92', 'Spieler: Dokument anlegen', p1, 'authenticated', format($x$insert into public.documents(title, storage_path) values ('UAT new', %L)$x$, p1::text || '/new.pdf'), 'rows=1');
  perform pg_temp.q('R93', 'Spieler: Dokument mit fremdem Uploader', p1, 'authenticated', format($x$insert into public.documents(title, storage_path, uploader_id) values ('UAT f', %L, %L)$x$, p1::text || '/f.pdf', p2), 'err');
  perform pg_temp.q('R94', 'Spieler: Beschreibung des eigenen Dokuments ändern', p1, 'authenticated', $x$update public.documents set description = 'neu' where title = 'UAT new'$x$, 'rows=1');
  perform pg_temp.q('R95', 'Spieler: fremdes Dokument löschen', p1, 'authenticated', $x$delete from public.documents where title = 'UAT pub'$x$, 'rows=0');
  perform pg_temp.q('R96', 'Spieler: eigenes Dokument löschen', p1, 'authenticated', $x$delete from public.documents where title = 'UAT new'$x$, 'rows=1');
  perform pg_temp.q('R97', 'Spieler: Titel eines fremden Dokuments ändern', p1, 'authenticated', $x$update public.documents set title = 'UAT geklaut' where title = 'UAT pub'$x$, 'rows=0');
  perform pg_temp.q('R98', 'Spieler: eigenes Dokument zum Entwurf machen', p1, 'authenticated', $x$update public.documents set draft = true where title = 'UAT p1doc'$x$, 'err');
  perform pg_temp.q('R99', 'Spieler: Speicherpfad des eigenen Dokuments ändern', p1, 'authenticated', $x$update public.documents set storage_path = 'x/y.pdf' where title = 'UAT p1doc'$x$, 'err');
  perform pg_temp.q('R99a', 'Spieler: Titel des eigenen Dokuments ändern', p1, 'authenticated', $x$update public.documents set title = 'UAT p1doc', description = 'beschrieben' where title = 'UAT p1doc'$x$, 'rows=1');
  perform pg_temp.q('R99b', 'Spieler: Uploader des eigenen Dokuments ändern', p1, 'authenticated', format($x$update public.documents set uploader_id = %L where title = 'UAT p1doc'$x$, p2), 'err');
  perform pg_temp.q('R530', 'Spieler: Ordner und Tags des eigenen Dokuments setzen', p1, 'authenticated', $x$update public.documents set folder = 'Handouts', tags = array['Karte','Kiel'] where title = 'UAT p1doc'$x$, 'rows=1');
  perform pg_temp.q('R531', 'Spieler: Ordner und Tags eines fremden Dokuments setzen', p1, 'authenticated', $x$update public.documents set folder = 'Geklaut' where title = 'UAT pub'$x$, 'rows=0');
  perform pg_temp.q('R532', 'Spieler: mehr als 12 Tags', p1, 'authenticated', $x$update public.documents set tags = array['a','b','c','d','e','f','g','h','i','j','k','l','m'] where title = 'UAT p1doc'$x$, 'err');
  perform pg_temp.q('R533', 'Spieler: Ordnername über 60 Zeichen', p1, 'authenticated', $x$update public.documents set folder = repeat('x', 61) where title = 'UAT p1doc'$x$, 'err');
  perform pg_temp.q('R100', 'Spieler: Storage sieht eigene + freigegebene Dateien', p1, 'authenticated', $x$select count(*) from storage.objects where bucket_id = 'documents'$x$, 'n=2');
  perform pg_temp.q('R101', 'Spieler: Upload in eigenen Ordner', p1, 'authenticated', format($x$insert into storage.objects(bucket_id,name) values ('documents', %L)$x$, p1::text || '/x.pdf'), 'rows=1');
  perform pg_temp.q('R102', 'Spieler: Upload in fremden Ordner', p1, 'authenticated', format($x$insert into storage.objects(bucket_id,name) values ('documents', %L)$x$, p2::text || '/x.pdf'), 'err');
  perform pg_temp.q('R103', 'Spieler: fremde Datei löschen', p1, 'authenticated', format($x$delete from storage.objects where bucket_id='documents' and name = %L$x$, p2::text || '/p2.pdf'), 'rows=0|err');
  perform pg_temp.q('R104', 'Spieler: Upload in anderen Bucket', p1, 'authenticated', format($x$insert into storage.objects(bucket_id,name) values ('nope', %L)$x$, p1::text || '/x.pdf'), 'err');
  perform pg_temp.q('R110', 'Spieler: sieht Spielerkarte', p1, 'authenticated', 'select count(*) from public.player_map_nodes', 'n=' || nnodes);
  perform pg_temp.q('R111', 'Spieler: Knoten anlegen', p1, 'authenticated', $x$insert into public.player_map_nodes(label) values ('UAT n1')$x$, 'rows=1');
  perform pg_temp.q('R112', 'Spieler: doppelter Name (Groß/Klein)', p1, 'authenticated', $x$insert into public.player_map_nodes(label) values ('uat N1')$x$, 'err');
  perform pg_temp.q('R113', 'Spieler: Knoten ändern', p1, 'authenticated', $x$update public.player_map_nodes set description = 'd' where label = 'UAT n1'$x$, 'rows=1');
  perform pg_temp.q('R114', 'Spieler: Knoten löschen', p1, 'authenticated', $x$delete from public.player_map_nodes where label = 'UAT n1'$x$, 'rows=1');
  perform pg_temp.q('R115', 'Spieler: Kante anlegen', p1, 'authenticated', format('insert into public.player_map_edges(from_node,to_node) values (%L,%L)', nB, nA), 'rows=1');
  perform pg_temp.q('R116', 'Spieler: Kante auf sich selbst', p1, 'authenticated', format('insert into public.player_map_edges(from_node,to_node) values (%L,%L)', nA, nA), 'err');
  perform pg_temp.q('R117', 'Spieler: Kante löschen', p1, 'authenticated', format('delete from public.player_map_edges where id = %L', eAB), 'rows=1');
  perform pg_temp.q('R118', 'Spieler: Kante mit ungültiger Richtung', p1, 'authenticated', format($x$insert into public.player_map_edges(from_node,to_node,direction) values (%L,%L,'x')$x$, nA, nB), 'err');
  perform pg_temp.q('R120', 'Spieler: ST-Positionen sichtbar', p1, 'authenticated', $x$select count(*) from public.map_positions where scope = 'st'$x$, 'n=0');
  perform pg_temp.q('R121', 'Spieler: ST-Position schreiben', p1, 'authenticated', $x$insert into public.map_positions(scope,node_key,x,y) values ('st','z',1,1)$x$, 'err');
  perform pg_temp.q('R122', 'Spieler: Spielerkarten-Position schreiben', p1, 'authenticated', $x$insert into public.map_positions(scope,node_key,x,y) values ('player','uat-p1',1,1)$x$, 'rows=1');
  perform pg_temp.q('R123', 'Spieler: ST-Position ändern', p1, 'authenticated', $x$update public.map_positions set x = 5 where scope = 'st'$x$, 'rows=0');
  perform pg_temp.q('R124', 'Spieler: ST-Position löschen', p1, 'authenticated', $x$delete from public.map_positions where scope = 'st'$x$, 'rows=0');
  perform pg_temp.q('R125', 'Spieler: ungültiger Scope', p1, 'authenticated', $x$insert into public.map_positions(scope,node_key,x,y) values ('x','z',1,1)$x$, 'err');
  perform pg_temp.q('R130', 'Spieler: brain_cache lesen', p1, 'authenticated', 'select count(*) from public.brain_cache', 'n=0');
  perform pg_temp.q('R131', 'Spieler: brain_cache schreiben', p1, 'authenticated', $x$insert into public.brain_cache(id,payload) values (1,'{}')$x$, 'err');
  perform pg_temp.q('R135', 'Spieler: is_st() ist false', p1, 'authenticated', 'select count(*) from (select 1 where public.is_st()) s', 'n=0');
  perform pg_temp.q('R136', 'Spieler: is_member() ist true', p1, 'authenticated', 'select count(*) from (select 1 where public.is_member()) s', 'n=1');
  perform pg_temp.q('R137', 'Spieler: ping() gibt es nicht mehr', p1, 'authenticated', 'select count(*) from (select public.ping() as v) s where v is not null', 'err');
  perform pg_temp.q('R126', 'Spieler: Rolle eines anderen auf st setzen', p1, 'authenticated', format($x$update public.profiles set role = 'st' where id = %L$x$, p2), 'rows=0');
  perform pg_temp.q('R127', 'Spieler: brain_cache ändern', p1, 'authenticated', $x$update public.brain_cache set payload = '{}'$x$, 'rows=0|err');
  perform pg_temp.q('R128', 'Spieler: brain_cache löschen', p1, 'authenticated', 'delete from public.brain_cache', 'rows=0|err');
  perform pg_temp.q('R129', 'Spieler: Session-Notiz im Namen eines anderen als Spieler anlegen', p1, 'authenticated', format($x$insert into public.session_notes(session_number, author_id, body) values (1, %L, 'x')$x$, p2), 'err');
  perform pg_temp.q('R132', 'Spieler: eigenes Profil löschen', p1, 'authenticated', format('delete from public.profiles where id = %L', p1), 'rows=0');
  perform pg_temp.q('R133', 'Spieler: private Notiz im Namen eines anderen anlegen', p1, 'authenticated', format($x$insert into public.private_notes(owner_id, title) values (%L, 'x')$x$, p2), 'err');

  -- ---------- D: Storyteller ----------
  perform pg_temp.q('R140', 'ST: sieht alle Bögen', st, 'authenticated', 'select count(*) from public.characters', 'n=' || nchars);
  perform pg_temp.q('R141', 'ST: fremden Bogen ändern', st, 'authenticated', format($x$update public.characters set sheet = '{"hunger":1}' where id = %L$x$, ch2), 'rows=1');
  perform pg_temp.q('R142', 'ST: Bogen anlegen', st, 'authenticated', $x$insert into public.characters(name) values ('UAT Char')$x$, 'rows=1');
  perform pg_temp.q('R143', 'ST: Bogen löschen', st, 'authenticated', $x$delete from public.characters where name = 'UAT Char'$x$, 'rows=1');
  perform pg_temp.q('R144', 'ST: eigene Rolle ändern', st, 'authenticated', format($x$update public.profiles set role = 'player' where id = %L$x$, st), 'err');
  perform pg_temp.q('R145', 'ST: fremden Anzeigenamen ändern', st, 'authenticated', format($x$update public.profiles set display_name = 'x' where id = %L$x$, p2), 'rows=1');
  perform pg_temp.q('R146', 'ST: eigenen Anzeigenamen ändern', st, 'authenticated', format($x$update public.profiles set display_name = 'Roland' where id = %L$x$, st), 'rows=1');
  perform pg_temp.q('R150', 'ST: liest private Notizen der Spieler', st, 'authenticated', $x$select count(*) from public.private_notes where title like 'UAT%'$x$, 'n=3');
  perform pg_temp.q('R151', 'ST: ändert private Notiz eines Spielers', st, 'authenticated', $x$update public.private_notes set body = 'x' where title = 'UAT pn1'$x$, 'rows=1');
  perform pg_temp.q('R152', 'ST: löscht private Notiz eines Spielers', st, 'authenticated', $x$delete from public.private_notes where title = 'UAT pn1'$x$, 'rows=1');
  perform pg_temp.q('R153', 'ST: Session löschen', st, 'authenticated', 'delete from public.sessions where number = 9001', 'rows=1');
  perform pg_temp.q('R154', 'ST: sieht ST-Wiki-Seite', st, 'authenticated', format('select count(*) from public.wiki_pages where id = %L', pg_st), 'n=1');
  perform pg_temp.q('R155', 'ST: löscht fremde Wiki-Seite', st, 'authenticated', format('delete from public.wiki_pages where id = %L', pg_st), 'rows=1');
  perform pg_temp.q('R156', 'ST: benennt Kategorie um', st, 'authenticated', $x$update public.wiki_categories set name = 'UAT Kat2' where name = 'UAT Kat'$x$, 'rows=1');
  perform pg_temp.q('R157', 'ST: löscht Kategorie', st, 'authenticated', $x$delete from public.wiki_categories where name = 'UAT Kat2'$x$, 'rows=1');
  perform pg_temp.q('R158', 'ST: legt ST-Kategorie an', st, 'authenticated', $x$insert into public.wiki_categories(name, st_only) values ('UAT st2', true)$x$, 'rows=1');
  perform pg_temp.q('R159', 'ST: Kategorie mit Seiten löschen (restrict)', st, 'authenticated', format('delete from public.wiki_categories where id = %L', catpub), 'err');
  perform pg_temp.q('R160', 'ST: sieht Entwürfe', st, 'authenticated', $x$select count(*) from public.documents where title like 'UAT%'$x$, 'n=4');
  perform pg_temp.q('R161', 'ST: gibt Entwurf frei', st, 'authenticated', $x$update public.documents set draft = false where title = 'UAT draft'$x$, 'rows=1');
  perform pg_temp.q('R162', 'ST: lädt Entwurf hoch', st, 'authenticated', format($x$insert into public.documents(title, storage_path, draft) values ('UAT d2', %L, true)$x$, st::text || '/d2.pdf'), 'rows=1');
  perform pg_temp.q('R164', 'ST: Titel eines fremden Dokuments ändern', st, 'authenticated', $x$update public.documents set title = 'UAT pub', description = 'vom ST' where title = 'UAT pub'$x$, 'rows=1');
  perform pg_temp.q('R164a', 'ST: Speicherpfad ändern bleibt gesperrt', st, 'authenticated', $x$update public.documents set storage_path = 'x/z.pdf' where title = 'UAT pub'$x$, 'err');
  perform pg_temp.q('R534', 'ST: Ordner und Tags eines fremden Dokuments setzen', st, 'authenticated', $x$update public.documents set folder = 'Karten', tags = array['Kiel'] where title = 'UAT pub'$x$, 'rows=1');
  perform pg_temp.q('R163', 'ST: löscht Spieler-Dokument', st, 'authenticated', $x$delete from public.documents where title = 'UAT p1doc'$x$, 'rows=1');
  perform pg_temp.q('R165', 'ST: Storage sieht alle Dateien', st, 'authenticated', $x$select count(*) from storage.objects where bucket_id = 'documents' and name like '%.pdf'$x$, 'n=5');
  perform pg_temp.q('R166', 'ST: Upload in eigenen Ordner', st, 'authenticated', format($x$insert into storage.objects(bucket_id,name) values ('documents', %L)$x$, st::text || '/x.pdf'), 'rows=1');
  perform pg_temp.q('R167', 'ST: Upload in fremden Ordner', st, 'authenticated', format($x$insert into storage.objects(bucket_id,name) values ('documents', %L)$x$, p1::text || '/st.pdf'), 'rows=1');
  perform pg_temp.q('R170', 'ST: liest ST-Positionen', st, 'authenticated', $x$select count(*) from public.map_positions where scope = 'st' and node_key = 'uat-s'$x$, 'n=1');
  perform pg_temp.q('R171', 'ST: schreibt ST-Position', st, 'authenticated', $x$insert into public.map_positions(scope,node_key,x,y) values ('st','uat-s2',1,1)$x$, 'rows=1');
  perform pg_temp.q('R172', 'ST: ändert ST-Position', st, 'authenticated', $x$update public.map_positions set x = 9 where scope = 'st' and node_key = 'uat-s2'$x$, 'rows=1');
  perform pg_temp.q('R173', 'ST: löscht ST-Position', st, 'authenticated', $x$delete from public.map_positions where scope = 'st' and node_key = 'uat-s2'$x$, 'rows=1');
  perform pg_temp.q('R175', 'ST: liest brain_cache', st, 'authenticated', 'select count(*) from public.brain_cache', 'n=0|n=1');
  perform pg_temp.q('R176', 'ST: schreibt brain_cache', st, 'authenticated', $x$insert into public.brain_cache(id,payload) values (1,'{}')$x$, 'err');
  perform pg_temp.q('R177', 'ST: ändert brain_cache', st, 'authenticated', $x$update public.brain_cache set payload = '{}'$x$, 'rows=0|err');
  perform pg_temp.q('R178', 'ST: löscht brain_cache', st, 'authenticated', 'delete from public.brain_cache', 'rows=0|err');
  perform pg_temp.q('R179', 'ST: is_st() ist true', st, 'authenticated', 'select count(*) from (select 1 where public.is_st()) s', 'n=1');
  perform pg_temp.q('R180', 'ST: Rolle eines Spielers ändern', st, 'authenticated', format($x$update public.profiles set role = 'st' where id = %L$x$, p2), 'rows=1');
  perform pg_temp.q('R181', 'ST: Rolle wieder zurücksetzen', st, 'authenticated', format($x$update public.profiles set role = 'player' where id = %L$x$, p2), 'rows=1');
  perform pg_temp.q('R182', 'ST: eigene Rolle ändern (gesperrt, kein Aussperren)', st, 'authenticated', format($x$update public.profiles set role = 'player' where id = %L$x$, st), 'err');
  perform pg_temp.q('R183', 'ST: eigenes Profil löschen (gesperrt)', st, 'authenticated', format('delete from public.profiles where id = %L', st), 'rows=0');
  perform pg_temp.q('R184', 'ST: Profil für ein Konto anlegen', st, 'authenticated', format($x$insert into public.profiles(id, display_name, role) values (%L, 'UAT neu', 'player')$x$, nop), 'rows=1');
  perform pg_temp.q('R185', 'ST: Profil eines Spielers löschen', st, 'authenticated', format('delete from public.profiles where id = %L', nop), 'rows=1');
  perform pg_temp.q('R186', 'ST: Session-Notiz eines Spielers ändern', st, 'authenticated', format($x$update public.session_notes set body = 'ST-Korrektur' where id = %L$x$, sn2), 'rows=1');
  perform pg_temp.q('R187', 'ST: Session-Notiz eines Spielers löschen', st, 'authenticated', format('delete from public.session_notes where id = %L', sn2), 'rows=1');
  perform pg_temp.q('R188', 'ST: Session-Notiz im Namen eines Spielers anlegen', st, 'authenticated', format($x$insert into public.session_notes(session_number, author_id, body) values (1, %L, 'Import')$x$, p1), 'rows=1');
  perform pg_temp.q('R189', 'ST: private Notiz im Namen eines Spielers anlegen', st, 'authenticated', format($x$insert into public.private_notes(owner_id, title) values (%L, 'UAT vom ST')$x$, p1), 'rows=1');

  -- ---------- F: Chroniken, Kapitel, Session-Infos, Szenen (v1.4) ----------
  perform pg_temp.q('R201', 'anon liest chronicles', null, 'anon', $x$select count(*) from public.chronicles$x$, 'err');
  perform pg_temp.q('R202', 'anon liest scenes', null, 'anon', $x$select count(*) from public.scenes$x$, 'err');
  perform pg_temp.q('R203', 'ohne Profil: chronicles', nop, 'authenticated', $x$select count(*) from public.chronicles$x$, 'n=0');
  perform pg_temp.q('R204', 'ohne Profil: chapters', nop, 'authenticated', $x$select count(*) from public.chapters$x$, 'n=0');
  perform pg_temp.q('R205', 'ohne Profil: session_info', nop, 'authenticated', $x$select count(*) from public.session_info$x$, 'n=0');
  perform pg_temp.q('R206', 'ohne Profil: scenes', nop, 'authenticated', $x$select count(*) from public.scenes$x$, 'n=0');
  perform pg_temp.q('R207', 'ohne Profil: scene_npcs', nop, 'authenticated', $x$select count(*) from public.scene_npcs$x$, 'n=0');
  perform pg_temp.q('R208', 'ohne Profil: Chronik anlegen', nop, 'authenticated', $x$insert into public.chronicles(title) values ('x')$x$, 'err');
  perform pg_temp.q('R210', 'Spieler: sieht laufende Chronik', p1, 'authenticated', $x$select count(*) from public.chronicles where title like 'UAT%'$x$, 'n=1');
  perform pg_temp.q('R211', 'Spieler: Entwurf ist unsichtbar', p1, 'authenticated', $x$select count(*) from public.chronicles where title = 'UAT Entwurf'$x$, 'n=0');
  perform pg_temp.q('R212', 'Spieler: Chronik anlegen', p1, 'authenticated', $x$insert into public.chronicles(title) values ('x')$x$, 'err');
  perform pg_temp.q('R213', 'Spieler: Chronik ändern', p1, 'authenticated', $x$update public.chronicles set title = 'x' where title = 'UAT laufend'$x$, 'rows=0');
  perform pg_temp.q('R214', 'Spieler: Chronik löschen', p1, 'authenticated', $x$delete from public.chronicles where title = 'UAT laufend'$x$, 'rows=0');
  perform pg_temp.q('R215', 'Spieler: sieht Kapitel der laufenden Chronik', p1, 'authenticated', $x$select count(*) from public.chapters where title like 'UAT%'$x$, 'n=1');
  perform pg_temp.q('R216', 'Spieler: Kapitel des Entwurfs unsichtbar', p1, 'authenticated', $x$select count(*) from public.chapters where title = 'UAT K1 Entwurf'$x$, 'n=0');
  perform pg_temp.q('R217', 'Spieler: Kapitel anlegen', p1, 'authenticated', format($x$insert into public.chapters(chronicle_id, number) values (%L, 2)$x$, chr_run), 'err');
  perform pg_temp.q('R218', 'Spieler: Kapitel ändern', p1, 'authenticated', $x$update public.chapters set title = 'x' where title = 'UAT K1'$x$, 'rows=0');
  perform pg_temp.q('R219', 'Spieler: Session-Infos ohne Entwurf', p1, 'authenticated', $x$select count(*) from public.session_info where session_number between 9201 and 9203$x$, 'n=2');
  perform pg_temp.q('R220', 'Spieler: Session-Info anlegen', p1, 'authenticated', $x$insert into public.session_info(session_number) values (9210)$x$, 'err');
  perform pg_temp.q('R221', 'Spieler: Session-Info ändern', p1, 'authenticated', $x$update public.session_info set summary = 'x' where session_number = 9201$x$, 'rows=0');
  perform pg_temp.q('R222', 'Spieler: Session-Info löschen', p1, 'authenticated', $x$delete from public.session_info where session_number = 9201$x$, 'rows=0');
  perform pg_temp.q('R223', 'Spieler: Szenen lesen', p1, 'authenticated', $x$select count(*) from public.scenes$x$, 'n=0');
  perform pg_temp.q('R224', 'Spieler: Szene anlegen', p1, 'authenticated', $x$insert into public.scenes(session_number, title) values (9201, 'x')$x$, 'err');
  perform pg_temp.q('R225', 'Spieler: Szene ändern', p1, 'authenticated', $x$update public.scenes set title = 'x'$x$, 'rows=0');
  perform pg_temp.q('R226', 'Spieler: Szene löschen', p1, 'authenticated', $x$delete from public.scenes$x$, 'rows=0');
  perform pg_temp.q('R227', 'Spieler: Szenen-NPCs lesen', p1, 'authenticated', $x$select count(*) from public.scene_npcs$x$, 'n=0');
  perform pg_temp.q('R228', 'Spieler: Szenen-NPC anlegen', p1, 'authenticated', format($x$insert into public.scene_npcs(scene_id, name) values (%L, 'x')$x$, sc1), 'err');
  perform pg_temp.q('R229', 'Spieler: Szenen-NPC ändern', p1, 'authenticated', $x$update public.scene_npcs set motivation = 'x'$x$, 'rows=0');
  perform pg_temp.q('R230', 'Spieler: Szenen-NPC löschen', p1, 'authenticated', $x$delete from public.scene_npcs$x$, 'rows=0');
  perform pg_temp.q('R231', 'Spieler: Szenen im Vorrat sind unsichtbar', p1, 'authenticated', $x$select count(*) from public.scenes where title = 'UAT Vorrat Fix'$x$, 'n=0');
  perform pg_temp.q('R240', 'ST: sieht alle Chroniken', st, 'authenticated', $x$select count(*) from public.chronicles where title like 'UAT%'$x$, 'n=2');
  perform pg_temp.q('R241', 'ST: sieht alle Kapitel', st, 'authenticated', $x$select count(*) from public.chapters where title like 'UAT%'$x$, 'n=2');
  perform pg_temp.q('R242', 'ST: sieht alle Session-Infos', st, 'authenticated', $x$select count(*) from public.session_info where session_number between 9201 and 9203$x$, 'n=3');
  perform pg_temp.q('R243', 'ST: Chronik anlegen', st, 'authenticated', $x$insert into public.chronicles(title) values ('UAT neu')$x$, 'rows=1');
  perform pg_temp.q('R244', 'ST: Chronik ändern', st, 'authenticated', $x$update public.chronicles set status = 'done' where title = 'UAT neu'$x$, 'rows=1');
  perform pg_temp.q('R245', 'ST: ungültiger Chronik-Status', st, 'authenticated', $x$insert into public.chronicles(title, status) values ('UAT x', 'x')$x$, 'err');
  perform pg_temp.q('R246', 'ST: Chronik ohne Titel', st, 'authenticated', $x$insert into public.chronicles(title) values ('  ')$x$, 'err');
  perform pg_temp.q('R247', 'ST: Kapitel anlegen', st, 'authenticated', $x$insert into public.chapters(chronicle_id, number, title) select id, 1, 'UAT KN' from public.chronicles where title = 'UAT neu'$x$, 'rows=1');
  perform pg_temp.q('R248', 'ST: doppelte Kapitelnummer', st, 'authenticated', $x$insert into public.chapters(chronicle_id, number, title) select id, 1, 'UAT KN2' from public.chronicles where title = 'UAT neu'$x$, 'err');
  perform pg_temp.q('R249', 'ST: Kapitelnummer 0', st, 'authenticated', $x$insert into public.chapters(chronicle_id, number) select id, 0 from public.chronicles where title = 'UAT neu'$x$, 'err');
  perform pg_temp.q('R250', 'ST: Chronik löschen', st, 'authenticated', $x$delete from public.chronicles where title = 'UAT neu'$x$, 'rows=1');
  perform pg_temp.q('R251', 'Kapitel der gelöschten Chronik sind weg', st, 'authenticated', $x$select count(*) from public.chapters where title = 'UAT KN'$x$, 'n=0');
  perform pg_temp.q('R252', 'ST: Session-Info anlegen', st, 'authenticated', $x$insert into public.session_info(session_number, summary) values (9210, 'x')$x$, 'rows=1');
  perform pg_temp.q('R253', 'ST: Session-Info ändern', st, 'authenticated', $x$update public.session_info set summary = 'y' where session_number = 9210$x$, 'rows=1');
  perform pg_temp.q('R254', 'ST: Session-Nummer 0', st, 'authenticated', $x$insert into public.session_info(session_number) values (0)$x$, 'err');
  perform pg_temp.q('R255', 'ST: Szene anlegen', st, 'authenticated', $x$insert into public.scenes(session_number, position, title, outcomes) values (9201, 3, 'UAT Szene 3', '["Erfolg"]')$x$, 'rows=1');
  perform pg_temp.q('R256', 'ST: Szene ohne Titel', st, 'authenticated', $x$insert into public.scenes(session_number, title) values (9201, '')$x$, 'err');
  perform pg_temp.q('R257', 'ST: ungültiger Szenenstatus', st, 'authenticated', $x$insert into public.scenes(session_number, title, status) values (9201, 'UAT y', 'x')$x$, 'err');
  perform pg_temp.q('R258', 'ST: Ausgänge müssen eine Liste sein', st, 'authenticated', $x$insert into public.scenes(session_number, title, outcomes) values (9201, 'UAT z', '{}')$x$, 'err');
  perform pg_temp.q('R259', 'ST: sieht alle Szenen (inkl. Vorrat)', st, 'authenticated', $x$select count(*) from public.scenes where title like 'UAT%'$x$, 'n=4');
  perform pg_temp.q('R260', 'ST: Szene ändern', st, 'authenticated', $x$update public.scenes set status = 'played' where title = 'UAT Szene 3'$x$, 'rows=1');
  perform pg_temp.q('R261', 'ST: NPC an Szene hängen', st, 'authenticated', format($x$insert into public.scene_npcs(scene_id, notion_id, name, motivation) values (%L, 'abd', 'UAT NPC2', 'will x')$x$, sc1), 'rows=1');
  perform pg_temp.q('R262', 'ST: NPC ohne Namen', st, 'authenticated', format($x$insert into public.scene_npcs(scene_id, name) values (%L, '')$x$, sc1), 'err');
  perform pg_temp.q('R263', 'ST: sieht Szenen-NPCs', st, 'authenticated', $x$select count(*) from public.scene_npcs where notion_id in ('abc','abd')$x$, 'n=2');
  perform pg_temp.q('R264', 'ST: Szene löschen', st, 'authenticated', format($x$delete from public.scenes where id = %L$x$, sc1), 'rows=1');
  perform pg_temp.q('R265', 'NPCs der gelöschten Szene sind weg', st, 'authenticated', $x$select count(*) from public.scene_npcs where notion_id in ('abc','abd')$x$, 'n=0');
  perform pg_temp.q('R266', 'ST: laufende Chronik löschen', st, 'authenticated', format($x$delete from public.chronicles where id = %L$x$, chr_run), 'rows=1');
  perform pg_temp.q('R267', 'Session-Info bleibt, Chronik und Kapitel sind leer', st, 'authenticated', $x$select count(*) from public.session_info where session_number = 9201 and chronicle_id is null and chapter_id is null$x$, 'n=1');
  perform pg_temp.q('R268', 'ST: Szene ohne Session (Vorrat) anlegen', st, 'authenticated', $x$insert into public.scenes(title) values ('UAT Vorrat neu')$x$, 'rows=1');
  perform pg_temp.q('R269', 'ST: Session 0 bleibt verboten', st, 'authenticated', $x$insert into public.scenes(session_number, title) values (0, 'UAT null')$x$, 'err');
  perform pg_temp.q('R270', 'ST: Szene aus einer Session in den Vorrat legen', st, 'authenticated', $x$update public.scenes set session_number = null where title = 'UAT Szene 3'$x$, 'rows=1');
  perform pg_temp.q('R271', 'ST: Szene aus dem Vorrat einer Session zuordnen', st, 'authenticated', $x$update public.scenes set session_number = 9201 where title = 'UAT Vorrat neu'$x$, 'rows=1');
  perform pg_temp.q('R272', 'ST: sieht die Vorrat-Szenen', st, 'authenticated', $x$select count(*) from public.scenes where session_number is null and title like 'UAT%'$x$, 'n=2');
  perform pg_temp.q('R300', 'anon liest document_links', null, 'anon', $x$select count(*) from public.document_links$x$, 'err');
  perform pg_temp.q('R301', 'ohne Profil: document_links', nop, 'authenticated', $x$select count(*) from public.document_links$x$, 'n=0');
  perform pg_temp.q('R302', 'ohne Profil: Verknüpfung anlegen', nop, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key, label) values (%L, 'player', 'nx', 'x')$x$, d_pub), 'err');
  perform pg_temp.q('R303', 'Spieler: sieht Spielerkarten-Verknüpfungen zu sichtbaren Dokumenten', p1, 'authenticated', $x$select count(*) from public.document_links where label like 'UAT%'$x$, 'n=1');
  perform pg_temp.q('R304', 'Spieler: Verknüpfungen der Storytellerkarte unsichtbar', p1, 'authenticated', $x$select count(*) from public.document_links where scope = 'st'$x$, 'n=0');
  perform pg_temp.q('R305', 'Spieler: Verknüpfung zur Spielerkarte anlegen', p1, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key, label) values (%L, 'player', 'neu1', 'x')$x$, d_pub), 'rows=1');
  perform pg_temp.q('R306', 'Spieler: Verknüpfung mit einem Entwurf', p1, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key, label) values (%L, 'player', 'neu2', 'x')$x$, d_hid), 'err');
  perform pg_temp.q('R307', 'Spieler: Verknüpfung der Storytellerkarte anlegen', p1, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key, label) values (%L, 'st', 'neu3', 'x')$x$, d_pub), 'err');
  perform pg_temp.q('R308', 'Spieler: doppelte Verknüpfung', p1, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key, label) values (%L, 'player', 'neu1', 'x')$x$, d_pub), 'err');
  perform pg_temp.q('R309', 'Spieler: Verknüpfung im Namen eines anderen', p1, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key, created_by) values (%L, 'player', 'neu4', %L)$x$, d_pub, p2), 'err');
  perform pg_temp.q('R310', 'Spieler: ungültiger Bereich', p1, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key) values (%L, 'x', 'neu5')$x$, d_pub), 'err');
  perform pg_temp.q('R311', 'Spieler: Verknüpfung ändern', p1, 'authenticated', $x$update public.document_links set node_key = 'zz' where node_key = 'neu1'$x$, 'err');
  perform pg_temp.q('R312', 'Spieler: Verknüpfung der Storytellerkarte löschen', p1, 'authenticated', $x$delete from public.document_links where scope = 'st'$x$, 'rows=0');
  perform pg_temp.q('R313', 'Spieler: Spielerkarten-Verknüpfung löschen', p1, 'authenticated', $x$delete from public.document_links where node_key = 'neu1'$x$, 'rows=1');
  perform pg_temp.q('R320', 'ST: sieht alle Verknüpfungen', st, 'authenticated', $x$select count(*) from public.document_links where label like 'UAT%'$x$, 'n=3');
  perform pg_temp.q('R321', 'Verknüpfung am gelöschten Dokument ist weg', st, 'authenticated', format($x$select count(*) from public.document_links where document_id = %L$x$, d_p1), 'n=0');
  perform pg_temp.q('R322', 'ST: Verknüpfung zur Storytellerkarte anlegen', st, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key, label) values (%L, 'st', 'neu-st', 'x')$x$, d_pub), 'rows=1');
  perform pg_temp.q('R323', 'ST: Verknüpfung mit Entwurf anlegen', st, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key, label) values (%L, 'st', 'neu-st2', 'x')$x$, d_hid), 'rows=1');
  perform pg_temp.q('R324', 'ST: Verknüpfung der Storytellerkarte löschen', st, 'authenticated', $x$delete from public.document_links where node_key = 'neu-st'$x$, 'rows=1');
  perform pg_temp.q('R325', 'ST: Knoten der Spielerkarte löschen räumt Verknüpfungen auf', st, 'authenticated', $x$delete from public.player_map_nodes where label = 'UAT A'$x$, 'rows=1');
  perform pg_temp.q('R326', 'Verknüpfungen des gelöschten Knotens sind weg', st, 'authenticated', $x$select count(*) from public.document_links where label = 'UAT A'$x$, 'n=0');
  perform pg_temp.q('R327', 'ST: Verknüpfung mit leerem Schlüssel', st, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key, label) values (%L, 'player', '', 'x')$x$, d_pub), 'err');
  -- v1.10: einzelne Wiki-Seiten nur für den ST (st_only)
  perform pg_temp.q('R330', 'ST: legt versteckte Wiki-Seite an', st, 'authenticated', format($x$insert into public.wiki_pages(category_id, title, st_only) values (%L, 'UAT hidden', true)$x$, catpub), 'rows=1');
  perform pg_temp.q('R331', 'Spieler: sieht versteckte Wiki-Seite nicht', p1, 'authenticated', $x$select count(*) from public.wiki_pages where title = 'UAT hidden'$x$, 'n=0');
  perform pg_temp.q('R332', 'ST: sieht versteckte Wiki-Seite', st, 'authenticated', $x$select count(*) from public.wiki_pages where title = 'UAT hidden'$x$, 'n=1');
  perform pg_temp.q('R333', 'Spieler: versteckte Seite anlegen (Versuch)', p1, 'authenticated', format($x$insert into public.wiki_pages(category_id, title, st_only) values (%L, 'UAT hidden2', true)$x$, catpub), 'err');
  perform pg_temp.q('R334', 'Spieler: eigene Seite verstecken (Versuch)', p1, 'authenticated', format($x$update public.wiki_pages set st_only = true where title = 'UAT neu'$x$), 'err');
  perform pg_temp.q('R335', 'Spieler: eigene Seite ändern, Sichtbarkeit bleibt', p1, 'authenticated', format($x$update public.wiki_pages set body = 'f' where title = 'UAT neu'$x$), 'rows=1');
  perform pg_temp.q('R336', 'ST: versteckte Seite wieder sichtbar machen', st, 'authenticated', $x$update public.wiki_pages set st_only = false where title = 'UAT hidden'$x$, 'rows=1');
  perform pg_temp.q('R337', 'Spieler: Seite nach Freigabe sichtbar', p1, 'authenticated', $x$select count(*) from public.wiki_pages where title = 'UAT hidden'$x$, 'n=1');

  -- ---------- E: Konfiguration der Datenbank ----------
  perform pg_temp.q('R190', 'service_role darf brain_cache schreiben', null, 'postgres', $x$select count(*) from (select 1 where has_table_privilege('service_role','public.brain_cache','INSERT') and has_table_privilege('service_role','public.brain_cache','UPDATE')) s$x$, 'n=1');
  -- ---------- v1.15: Schutz der Spielercharakter-Knoten, Wiki-Verlauf ----------
  execute 'reset role';
  insert into public.player_map_nodes(label, is_pc) values ('UAT PC', true);
  perform pg_temp.q('R340', 'Spieler: Spielercharakter-Knoten löschen wirkt nicht', p1, 'authenticated', $x$delete from public.player_map_nodes where label = 'UAT PC'$x$, 'rows=0');
  perform pg_temp.q('R341', 'Spieler: Kennzeichen Spielercharakter entfernen', p1, 'authenticated', $x$update public.player_map_nodes set is_pc = false where label = 'UAT PC'$x$, 'err');
  perform pg_temp.q('R342', 'Spieler: Spielercharakter-Knoten beschreiben bleibt erlaubt', p1, 'authenticated', $x$update public.player_map_nodes set description = 'bekannt' where label = 'UAT PC'$x$, 'rows=1');
  perform pg_temp.q('R343', 'Spieler: normalen Knoten zum Spielercharakter machen', p1, 'authenticated', $x$update public.player_map_nodes set is_pc = true where label = 'UAT B'$x$, 'err');
  perform pg_temp.q('R344', 'ST: Kennzeichen ändern', st, 'authenticated', $x$update public.player_map_nodes set is_pc = true where label = 'UAT B'$x$, 'rows=1');
  perform pg_temp.q('R345', 'ST: Spielercharakter-Knoten löschen', st, 'authenticated', $x$delete from public.player_map_nodes where label = 'UAT PC'$x$, 'rows=1');
  perform pg_temp.q('R346', 'Spieler: Wiki-Seite für den Verlauf anlegen', p1, 'authenticated', format($x$insert into public.wiki_pages(category_id, title, body) values (%L, 'UAT Verlauf', 'erster Stand')$x$, catpub), 'rows=1');
  perform pg_temp.q('R347', 'Verlauf ist nach dem Anlegen leer', p1, 'authenticated', $x$select count(*) from public.wiki_page_versions v join public.wiki_pages p on p.id = v.page_id where p.title = 'UAT Verlauf'$x$, 'n=0');
  perform pg_temp.q('R348', 'Spieler 2: Text ändern', p2, 'authenticated', $x$update public.wiki_pages set body = 'zweiter Stand' where title = 'UAT Verlauf'$x$, 'rows=1');
  perform pg_temp.q('R349', 'Verlauf hält den alten Stand mit seinem Autor', p1, 'authenticated', format($x$select count(*) from public.wiki_page_versions where body = 'erster Stand' and saved_by = %L$x$, p1), 'n=1');
  perform pg_temp.q('R350', 'Änderung ohne Inhalt (nur Kategorie) erzeugt keinen Stand', p1, 'authenticated', format($x$update public.wiki_pages set category_id = %L where title = 'UAT Verlauf'$x$, catpub), 'rows=1');
  perform pg_temp.q('R351', 'Verlauf weiterhin ein Stand', p2, 'authenticated', $x$select count(*) from public.wiki_page_versions where title = 'UAT Verlauf'$x$, 'n=1');
  perform pg_temp.q('R352', 'Spieler: Verlauf nicht beschreibbar', p1, 'authenticated', $x$insert into public.wiki_page_versions(page_id, title) select id, 'x' from public.wiki_pages where title = 'UAT Verlauf'$x$, 'err');
  perform pg_temp.q('R353', 'Spieler: Verlauf nicht löschbar', p1, 'authenticated', $x$delete from public.wiki_page_versions$x$, 'err');
  perform pg_temp.q('R354', 'ohne Profil: kein Verlauf', nop, 'authenticated', $x$select count(*) from public.wiki_page_versions$x$, 'n=0');
  perform pg_temp.q('R355', 'ST: versteckt die Seite', st, 'authenticated', $x$update public.wiki_pages set st_only = true where title = 'UAT Verlauf'$x$, 'rows=1');
  perform pg_temp.q('R356', 'Spieler: Verlauf einer versteckten Seite unsichtbar', p1, 'authenticated', $x$select count(*) from public.wiki_page_versions where title = 'UAT Verlauf'$x$, 'n=0');
  perform pg_temp.q('R357', 'ST: sieht den Verlauf der versteckten Seite', st, 'authenticated', $x$select count(*) from public.wiki_page_versions where title = 'UAT Verlauf'$x$, 'n=1');
  perform pg_temp.q('R358', 'anon: kein Recht auf den Verlauf', null, 'anon', $x$select count(*) from public.wiki_page_versions$x$, 'err');
  perform pg_temp.q('R359', 'Seite löschen räumt den Verlauf auf', st, 'authenticated', $x$delete from public.wiki_pages where title = 'UAT Verlauf'$x$, 'rows=1');
  perform pg_temp.q('R360', 'Verlauf der gelöschten Seite ist weg', null, 'postgres', $x$select count(*) from public.wiki_page_versions where title = 'UAT Verlauf'$x$, 'n=0');
  perform pg_temp.q('R191', 'anon hat keine Tabellenrechte in public', null, 'postgres', $x$select count(*) from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public'$x$, 'n=0');
  perform pg_temp.q('R192', 'authenticated ohne TRUNCATE/REFERENCES/TRIGGER', null, 'postgres', $x$select count(*) from information_schema.role_table_grants where grantee = 'authenticated' and table_schema = 'public' and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER')$x$, 'n=0');
  perform pg_temp.q('R193', 'Funktionsrechte nur wie vorgesehen (ping_write, is_st, is_member, wiki_category_visible, return_character, session_visible, search_all, restore_backup, push_subscribe, shown_to_me)', null, 'postgres', $x$select count(*) from information_schema.role_routine_grants where grantee in ('anon','authenticated') and routine_schema = 'public'$x$, 'n=10');
  perform pg_temp.q('R194', 'RLS auf allen public-Tabellen', null, 'postgres', $x$select count(*) from pg_tables where schemaname = 'public' and not rowsecurity$x$, 'n=0');
  perform pg_temp.q('R195', 'Anzahl Policies public', null, 'postgres', $x$select count(*) from pg_policies where schemaname = 'public'$x$, 'n=102');
  perform pg_temp.q('R196', 'security definer Funktionen mit festem search_path', null, 'postgres', $x$select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%'))$x$, 'n=0');
  perform pg_temp.q('R197', 'Bucket documents ist privat, Limit 20 MB', null, 'postgres', $x$select count(*) from storage.buckets where id = 'documents' and not public and file_size_limit = 20971520$x$, 'n=1');
  perform pg_temp.q('R198', 'profiles.role akzeptiert nur st/player', null, 'postgres', format($x$insert into public.profiles(id, role) values (%L, 'admin')$x$, nop), 'err');
  perform pg_temp.q('R199', 'Realtime für Spielerkarte, Sessions, Wiki und Bögen (9 Tabellen)', null, 'postgres', $x$select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'$x$, 'n=9');
  perform pg_temp.q('R200', 'Selbstregistrierung: Profile entstehen nicht automatisch', null, 'postgres', $x$select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'auth' and c.relname = 'users' and not t.tgisinternal$x$, 'n=0');

  perform pg_temp.q('R361', 'anon: ping_write() schreibt und liefert ok:1', null, 'anon', $x$select count(*) from (select public.ping_write() as v) s where v = 'ok:1'$x$, 'n=1');
  perform pg_temp.q('R362', 'anon: zweiter ping_write() zählt hoch (ok:2)', null, 'anon', $x$select count(*) from (select public.ping_write() as v) s where v = 'ok:2'$x$, 'n=1');
  perform pg_temp.q('R363', 'Zeile in keepalive liegt wirklich vor (n=2)', null, 'postgres', $x$select count(*) from public.keepalive where id = 1 and n = 2$x$, 'n=1');
  perform pg_temp.q('R364', 'anon liest keepalive nicht', null, 'anon', $x$select count(*) from public.keepalive$x$, 'err');
  perform pg_temp.q('R365', 'anon ändert keepalive nicht direkt', null, 'anon', $x$update public.keepalive set n = 0$x$, 'err');
  perform pg_temp.q('R366', 'Spieler liest keepalive nicht', p1, 'authenticated', $x$select count(*) from public.keepalive$x$, 'err');
  perform pg_temp.q('R367', 'Spieler darf ping_write() nicht aufrufen', p1, 'authenticated', $x$select public.ping_write()$x$, 'err');
  perform pg_temp.q('R368', 'keepalive erlaubt nur die Zeile id=1', null, 'postgres', $x$insert into public.keepalive(id) values (2)$x$, 'err');

  -- ---------- Charakter-Creator (v1.24): Entwurf, Einreichen, Freischalten, Ausblenden ----------
  perform pg_temp.q('R401', 'Spieler legt einen eigenen Entwurf an', p1, 'authenticated', $x$insert into public.characters(name, owner_id, status) values ('UAT Entwurf P1', (select auth.uid()), 'draft')$x$, 'rows=1');
  perform pg_temp.q('R402', 'Spieler legt keinen Entwurf für eine andere Person an', p1, 'authenticated', format($x$insert into public.characters(name, owner_id, status) values ('UAT fremd', %L, 'draft')$x$, p2), 'err');
  perform pg_temp.q('R403', 'Spieler legt keinen freigegebenen Charakter an', p1, 'authenticated', $x$insert into public.characters(name, owner_id, status) values ('UAT direkt', (select auth.uid()), 'approved')$x$, 'err');
  perform pg_temp.q('R404', 'Spieler legt keinen bereits eingereichten Charakter an', p1, 'authenticated', $x$insert into public.characters(name, owner_id, status) values ('UAT direkt2', (select auth.uid()), 'submitted')$x$, 'err');
  perform pg_temp.q('R405', 'Spieler legt ohne Status nichts an (Standard approved ist dem ST vorbehalten)', p1, 'authenticated', $x$insert into public.characters(name, owner_id) values ('UAT ohne Status', (select auth.uid()))$x$, 'err');
  perform pg_temp.q('R406', 'Anderer Spieler sieht den Entwurf nicht', p2, 'authenticated', $x$select count(*) from public.characters where name = 'UAT Entwurf P1'$x$, 'n=0');
  perform pg_temp.q('R407', 'Auch der Storyteller sieht fremde Entwürfe nicht', st, 'authenticated', $x$select count(*) from public.characters where name = 'UAT Entwurf P1'$x$, 'n=0');
  perform pg_temp.q('R408', 'Besitzer sieht seinen Entwurf', p1, 'authenticated', $x$select count(*) from public.characters where name = 'UAT Entwurf P1'$x$, 'n=1');
  perform pg_temp.q('R409', 'Besitzer bearbeitet den Entwurf (Name, Sheet, Creation)', p1, 'authenticated', $x$update public.characters set name = 'UAT Entwurf P1', sheet = '{"a":1}', creation = '{"v":1}' where name = 'UAT Entwurf P1'$x$, 'rows=1');
  perform pg_temp.q('R410', 'Entwurf wird zum Storyteller gar nicht erst freigegeben: approved nur durch ST', p1, 'authenticated', $x$update public.characters set status = 'approved' where name = 'UAT Entwurf P1'$x$, 'err');
  perform pg_temp.q('R411', 'Besitzer reicht den Entwurf ein', p1, 'authenticated', $x$update public.characters set status = 'submitted' where name = 'UAT Entwurf P1'$x$, 'rows=1');
  perform pg_temp.q('R412', 'Einreichdatum wurde gesetzt', null, 'postgres', $x$select count(*) from public.characters where name = 'UAT Entwurf P1' and submitted_at is not null$x$, 'n=1');
  perform pg_temp.q('R413', 'Storyteller sieht den eingereichten Charakter', st, 'authenticated', $x$select count(*) from public.characters where name = 'UAT Entwurf P1' and status = 'submitted'$x$, 'n=1');
  perform pg_temp.q('R414', 'Anderer Spieler sieht den eingereichten Charakter nicht', p2, 'authenticated', $x$select count(*) from public.characters where name = 'UAT Entwurf P1'$x$, 'n=0');
  perform pg_temp.q('R415', 'Eingereichter Bogen ist für den Besitzer gesperrt (Sheet)', p1, 'authenticated', $x$update public.characters set sheet = '{"a":2}' where name = 'UAT Entwurf P1'$x$, 'err');
  perform pg_temp.q('R416', 'Eingereichter Bogen ist für den Besitzer gesperrt (Name)', p1, 'authenticated', $x$update public.characters set name = 'UAT geaendert' where name = 'UAT Entwurf P1'$x$, 'err');
  perform pg_temp.q('R417', 'Besitzer setzt eingereicht nicht selbst auf approved', p1, 'authenticated', $x$update public.characters set status = 'approved' where name = 'UAT Entwurf P1'$x$, 'err');
  perform pg_temp.q('R418', 'Besitzer löscht keinen eingereichten Charakter', p1, 'authenticated', $x$delete from public.characters where name = 'UAT Entwurf P1'$x$, 'rows=0');
  perform pg_temp.q('R419', 'Besitzer zieht den eingereichten Charakter zurück', p1, 'authenticated', $x$update public.characters set status = 'draft' where name = 'UAT Entwurf P1'$x$, 'rows=1');
  perform pg_temp.q('R420', 'Besitzer reicht erneut ein', p1, 'authenticated', $x$update public.characters set status = 'submitted' where name = 'UAT Entwurf P1'$x$, 'rows=1');
  perform pg_temp.q('R421', 'Besitzer schreibt keine Rückmeldung des Storytellers', p1, 'authenticated', $x$update public.characters set st_feedback = 'ok' where name = 'UAT Entwurf P1'$x$, 'err');
  perform pg_temp.q('R422', 'Storyteller gibt frei', st, 'authenticated', $x$update public.characters set status = 'approved', visible = true, st_feedback = '' where name = 'UAT Entwurf P1'$x$, 'rows=1');
  perform pg_temp.q('R423', 'Freigegebener Charakter ist für andere Spieler sichtbar', p2, 'authenticated', $x$select count(*) from public.characters where name = 'UAT Entwurf P1'$x$, 'n=1');
  perform pg_temp.q('R424', 'Besitzer bearbeitet den freigegebenen Bogen weiter wie bisher', p1, 'authenticated', $x$update public.characters set sheet = '{"a":3}' where name = 'UAT Entwurf P1'$x$, 'rows=1');
  perform pg_temp.q('R425', 'Besitzer zieht einen freigegebenen Charakter nicht zurück', p1, 'authenticated', $x$update public.characters set status = 'draft' where name = 'UAT Entwurf P1'$x$, 'err');
  perform pg_temp.q('R426', 'Besitzer blendet seinen Charakter nicht selbst aus', p1, 'authenticated', $x$update public.characters set visible = false where name = 'UAT Entwurf P1'$x$, 'err');
  perform pg_temp.q('R427', 'Besitzer wechselt den Besitzer nicht', p1, 'authenticated', format($x$update public.characters set owner_id = %L where name = 'UAT Entwurf P1'$x$, p2), 'err');
  perform pg_temp.q('R428', 'Storyteller blendet einen freigegebenen Charakter aus', st, 'authenticated', $x$update public.characters set visible = false where name = 'UAT Entwurf P1'$x$, 'rows=1');
  perform pg_temp.q('R429', 'Ausgeblendet: andere Spieler sehen ihn nicht mehr', p2, 'authenticated', $x$select count(*) from public.characters where name = 'UAT Entwurf P1'$x$, 'n=0');
  perform pg_temp.q('R430', 'Ausgeblendet: Besitzer sieht ihn weiter', p1, 'authenticated', $x$select count(*) from public.characters where name = 'UAT Entwurf P1'$x$, 'n=1');
  perform pg_temp.q('R431', 'Ausgeblendet: Storyteller sieht ihn weiter', st, 'authenticated', $x$select count(*) from public.characters where name = 'UAT Entwurf P1'$x$, 'n=1');
  perform pg_temp.q('R432', 'Storyteller blendet wieder ein', st, 'authenticated', $x$update public.characters set visible = true where name = 'UAT Entwurf P1'$x$, 'rows=1');
  perform pg_temp.q('R433', 'Wieder eingeblendet: andere Spieler sehen ihn', p2, 'authenticated', $x$select count(*) from public.characters where name = 'UAT Entwurf P1'$x$, 'n=1');
  -- Zurückgeben mit Rückmeldung
  perform pg_temp.q('R434', 'Zweite Person legt einen Entwurf an', p2, 'authenticated', $x$insert into public.characters(name, owner_id, status) values ('UAT Entwurf P2', (select auth.uid()), 'draft')$x$, 'rows=1');
  perform pg_temp.q('R435', 'Zweite Person reicht ein', p2, 'authenticated', $x$update public.characters set status = 'submitted' where name = 'UAT Entwurf P2'$x$, 'rows=1');
  perform pg_temp.q('R436', 'Storyteller gibt mit Rückmeldung zurück (Funktion)', st, 'authenticated', $x$select count(*) from (select public.return_character((select id from public.characters where name = 'UAT Entwurf P2' and status = 'submitted' limit 1), 'Bitte ändern')) x$x$, 'n=1');
  perform pg_temp.q('R436a', 'Ein Spieler ruft return_character nicht auf', p1, 'authenticated', $x$select count(*) from (select public.return_character(gen_random_uuid(), 'x')) x$x$, 'err');
  perform pg_temp.q('R436b', 'anon ruft return_character nicht auf', null, 'anon', $x$select count(*) from (select public.return_character(gen_random_uuid(), 'x')) x$x$, 'err');
  perform pg_temp.q('R436c', 'Zurückgeben ohne Rückmeldung scheitert', st, 'authenticated', $x$select count(*) from (select public.return_character(gen_random_uuid(), '  ')) x$x$, 'err');
  perform pg_temp.q('R436d', 'Zurückgeben eines nicht eingereichten Charakters scheitert', st, 'authenticated', $x$select count(*) from (select public.return_character((select id from public.characters where name = 'UAT Entwurf P1' limit 1), 'x')) x$x$, 'err');
  perform pg_temp.q('R437', 'Besitzerin sieht die Rückmeldung am Entwurf', p2, 'authenticated', $x$select count(*) from public.characters where name = 'UAT Entwurf P2' and st_feedback = 'Bitte ändern' and status = 'draft'$x$, 'n=1');
  perform pg_temp.q('R438', 'Zurückgegebener Entwurf ist für den Storyteller wieder unsichtbar', st, 'authenticated', $x$select count(*) from public.characters where name = 'UAT Entwurf P2'$x$, 'n=0');
  perform pg_temp.q('R439', 'Besitzerin löscht ihren eigenen Entwurf', p2, 'authenticated', $x$delete from public.characters where name = 'UAT Entwurf P2'$x$, 'rows=1');
  perform pg_temp.q('R440', 'Spieler löscht keinen freigegebenen Charakter', p1, 'authenticated', $x$delete from public.characters where name = 'UAT Entwurf P1'$x$, 'rows=0');
  perform pg_temp.q('R441', 'Storyteller legt weiter freigegebene Charaktere direkt an (Standard approved, sichtbar)', st, 'authenticated', $x$insert into public.characters(name, clan) values ('UAT ST direkt', 'Toreador')$x$, 'rows=1');
  perform pg_temp.q('R442', 'ST-Charakter ohne Besitzer ist freigegeben und sichtbar, aber nur für den Storyteller lesbar (seit 1.48.0)', st, 'authenticated', $x$select count(*) from public.characters where name = 'UAT ST direkt' and status = 'approved' and visible$x$, 'n=1');
  perform pg_temp.q('R442a', 'Ohne zugeordnete Person sieht kein Spieler den Charakter', p2, 'authenticated', $x$select count(*) from public.characters where name = 'UAT ST direkt'$x$, 'n=0');
  perform pg_temp.q('R442b', 'Ohne zugeordnete Person: auch der Spieler, der ihn früher gesehen hätte, sieht ihn nicht', p1, 'authenticated', $x$select count(*) from public.characters where owner_id is null$x$, 'n=0');
  perform pg_temp.q('R442c', 'Storyteller sieht Charaktere ohne Besitzer', st, 'authenticated', $x$select count(*) from public.characters where owner_id is null$x$, 'n=' || (select count(*) from public.characters where owner_id is null));
  perform pg_temp.q('R443', 'Bestehende Charaktere bleiben freigegeben und sichtbar', null, 'postgres', $x$select count(*) from public.characters where clan in ('Tremere', 'Ventrue', 'Malkavian') and status = 'approved' and visible$x$, 'n=3');
  perform pg_temp.q('R444', 'Ungültiger Status wird abgelehnt', st, 'authenticated', $x$update public.characters set status = 'geheim' where name = 'UAT ST direkt'$x$, 'err');
  perform pg_temp.q('R445', 'anon liest keine Charaktere', null, 'anon', $x$select count(*) from public.characters$x$, 'err');
  perform pg_temp.q('R446', 'Konto ohne Profil sieht keine Charaktere und legt keinen Entwurf an', nop, 'authenticated', $x$insert into public.characters(name, owner_id, status) values ('UAT ohne Profil', (select auth.uid()), 'draft')$x$, 'err');
  perform pg_temp.q('R447', 'Storyteller löscht einen freigegebenen Charakter', st, 'authenticated', $x$delete from public.characters where name = 'UAT ST direkt'$x$, 'rows=1');
  perform pg_temp.q('R451', 'ST: Änderung für die ST-Karte vormerken', st, 'authenticated', $x$insert into public.st_map_changes(kind, target, target_label, payload) values ('npc_update', 'abc123', 'UAT NPC', '{"Status":"Tot"}')$x$, 'rows=1');
  perform pg_temp.q('R452', 'ST: neue Beziehung vormerken (ohne Ziel)', st, 'authenticated', $x$insert into public.st_map_changes(kind, payload) values ('rel_create', '{"Von (NPC)":"abc123"}')$x$, 'rows=1');
  perform pg_temp.q('R453', 'create mit Ziel wird abgelehnt', st, 'authenticated', $x$insert into public.st_map_changes(kind, target) values ('npc_create', 'abc123')$x$, 'err');
  perform pg_temp.q('R454', 'update ohne Ziel wird abgelehnt', st, 'authenticated', $x$insert into public.st_map_changes(kind) values ('rel_update')$x$, 'err');
  perform pg_temp.q('R455', 'unbekannte Art wird abgelehnt', st, 'authenticated', $x$insert into public.st_map_changes(kind, target) values ('npc_move', 'x')$x$, 'err');
  perform pg_temp.q('R456', 'unbekannter Status wird abgelehnt', st, 'authenticated', $x$update public.st_map_changes set status = 'done'$x$, 'err');
  perform pg_temp.q('R457', 'ST: liest die Änderungen', st, 'authenticated', $x$select count(*) from public.st_map_changes where status = 'pending'$x$, 'n=2');
  perform pg_temp.q('R458', 'Spieler: sieht keine Änderungen', p1, 'authenticated', $x$select count(*) from public.st_map_changes$x$, 'n=0');
  perform pg_temp.q('R459', 'Spieler: kann nichts vormerken', p1, 'authenticated', $x$insert into public.st_map_changes(kind, payload) values ('npc_create', '{"Name":"x"}')$x$, 'err');
  perform pg_temp.q('R460', 'Spieler: ändert keine Änderung', p1, 'authenticated', $x$update public.st_map_changes set status = 'applied'$x$, 'rows=0');
  perform pg_temp.q('R461', 'Spieler: löscht keine Änderung', p1, 'authenticated', $x$delete from public.st_map_changes$x$, 'rows=0');
  perform pg_temp.q('R462', 'ohne Profil: keine Änderungen sichtbar', nop, 'authenticated', $x$select count(*) from public.st_map_changes$x$, 'n=0');
  perform pg_temp.q('R463', 'anon: kein Zugriff auf die Änderungen', null, 'anon', $x$select count(*) from public.st_map_changes$x$, 'err');
  perform pg_temp.q('R464', 'ST: markiert als übernommen', st, 'authenticated', $x$update public.st_map_changes set status = 'applied', applied_at = now() where kind = 'npc_update'$x$, 'rows=1');
  perform pg_temp.q('R465', 'ST: verwirft eine Änderung durch Löschen', st, 'authenticated', $x$delete from public.st_map_changes where kind = 'rel_create'$x$, 'rows=1');

  -- v1.30: gemeinsames Würfelprotokoll
  perform pg_temp.q('R470', 'anon: kein Zugriff auf Würfe', null, 'anon', $x$select count(*) from public.dice_rolls$x$, 'err');
  perform pg_temp.q('R471', 'anon: kein Zugriff auf Anforderungen', null, 'anon', $x$select count(*) from public.dice_requests$x$, 'err');
  perform pg_temp.q('R472', 'ohne Profil: Würfe unsichtbar', nop, 'authenticated', $x$select count(*) from public.dice_rolls$x$, 'n=0');
  perform pg_temp.q('R473', 'ohne Profil: Wurf anlegen', nop, 'authenticated', $x$insert into public.dice_rolls(pool, normal_dice) values (1, '{5}')$x$, 'err');
  perform pg_temp.q('R474', 'Spieler: würfelt eigenen Charakter (Messy: zwei Zehnen, eine davon Hunger)', p1, 'authenticated', format($x$insert into public.dice_rolls(character_id, who, pool, hunger, normal_dice, hunger_dice, difficulty, successes, win, critical, messy, bestial) values (%L, 'UAT Lukas', 3, 1, '{10,4}', '{10}', 0, 99, false, false, false, true)$x$, ch1), 'rows=1');
  perform pg_temp.q('R475', 'Trigger rechnet nach: 4 Erfolge, kritisch, Messy, nicht Bestial (gefälschtes Ergebnis wird überschrieben)', p1, 'authenticated', $x$select count(*) from public.dice_rolls where who = 'UAT Lukas' and successes = 4 and win and critical and messy and not bestial$x$, 'n=1');
  perform pg_temp.q('R476', 'Spieler: Wurf für fremden Charakter', p1, 'authenticated', format($x$insert into public.dice_rolls(character_id, pool, normal_dice) values (%L, 1, '{5}')$x$, ch2), 'err');
  perform pg_temp.q('R477', 'Spieler: Wurf im Namen eines anderen', p1, 'authenticated', format($x$insert into public.dice_rolls(user_id, pool, normal_dice) values (%L, 1, '{5}')$x$, p2), 'err');
  perform pg_temp.q('R478', 'Spieler: Würfelwert 11', p1, 'authenticated', $x$insert into public.dice_rolls(pool, normal_dice) values (1, '{11}')$x$, 'err');
  perform pg_temp.q('R479', 'Spieler: Würfelzahl passt nicht zum Pool', p1, 'authenticated', $x$insert into public.dice_rolls(pool, normal_dice) values (3, '{5,6}')$x$, 'err');
  perform pg_temp.q('R480', 'Spieler: Hunger-Würfel passen nicht zum Hunger', p1, 'authenticated', $x$insert into public.dice_rolls(pool, hunger, normal_dice, hunger_dice) values (2, 1, '{5,6}', '{}')$x$, 'err');
  perform pg_temp.q('R481', 'Fehlschlag mit Hunger-Eins ist Bestial', p1, 'authenticated', format($x$insert into public.dice_rolls(character_id, who, pool, hunger, normal_dice, hunger_dice, difficulty) values (%L, 'UAT Bestial', 2, 1, '{3}', '{1}', 0)$x$, ch1), 'rows=1');
  perform pg_temp.q('R482', 'Bestial wird gesetzt, kein Erfolg', p2, 'authenticated', $x$select count(*) from public.dice_rolls where who = 'UAT Bestial' and bestial and not win and successes = 0$x$, 'n=1');
  perform pg_temp.q('R483', 'Spieler 2 sieht Würfe aller', p2, 'authenticated', $x$select count(*) from public.dice_rolls where who like 'UAT%'$x$, 'n=2');
  perform pg_temp.q('R484', 'Spieler: Wurf ändern', p1, 'authenticated', $x$update public.dice_rolls set successes = 9$x$, 'err');
  perform pg_temp.q('R485', 'Spieler: Wurf löschen', p1, 'authenticated', $x$delete from public.dice_rolls$x$, 'rows=0');
  perform pg_temp.q('R486', 'ST: würfelt für NPC ohne Charakter', st, 'authenticated', $x$insert into public.dice_rolls(who, pool, normal_dice, difficulty) values ('UAT NPC', 2, '{7,2}', 2)$x$, 'rows=1');
  perform pg_temp.q('R487', 'ST: Schwierigkeit 2 bei einem Erfolg verfehlt', st, 'authenticated', $x$select count(*) from public.dice_rolls where who = 'UAT NPC' and successes = 1 and not win$x$, 'n=1');
  perform pg_temp.q('R488', 'ST: würfelt für fremden Charakter', st, 'authenticated', format($x$insert into public.dice_rolls(character_id, who, pool, normal_dice) values (%L, 'UAT ST-fuer-Spieler', 1, '{6}')$x$, ch1), 'rows=1');
  perform pg_temp.q('R489', 'Spieler: legt keine Anforderung an', p1, 'authenticated', $x$insert into public.dice_requests(label) values ('UAT Wahrnehmung')$x$, 'err');
  perform pg_temp.q('R490', 'ST: fordert Wurf für alle an', st, 'authenticated', $x$insert into public.dice_requests(label, difficulty) values ('UAT Wahrnehmung', 3)$x$, 'rows=1');
  perform pg_temp.q('R491', 'ST: Anforderung für einen Charakter', st, 'authenticated', format($x$insert into public.dice_requests(label, character_id) values ('UAT Wille', %L)$x$, ch1), 'rows=1');
  perform pg_temp.q('R492', 'ST: Anforderung ohne Text', st, 'authenticated', $x$insert into public.dice_requests(label) values ('')$x$, 'err');
  perform pg_temp.q('R493', 'Spieler: sieht Anforderungen', p1, 'authenticated', $x$select count(*) from public.dice_requests where label like 'UAT%'$x$, 'n=2');
  perform pg_temp.q('R494', 'Spieler: Wurf erfüllt Anforderung', p1, 'authenticated', format($x$insert into public.dice_rolls(character_id, who, pool, normal_dice, request_id) select %L, 'UAT erfuellt', 1, '{6}', id from public.dice_requests where label = 'UAT Wahrnehmung'$x$, ch1), 'rows=1');
  perform pg_temp.q('R495', 'Spieler: löscht keine Anforderung', p1, 'authenticated', $x$delete from public.dice_requests$x$, 'rows=0');
  perform pg_temp.q('R496', 'ST: nimmt Anforderung zurück, Würfe bleiben (request_id leer)', st, 'authenticated', $x$delete from public.dice_requests where label = 'UAT Wahrnehmung'$x$, 'rows=1');
  perform pg_temp.q('R497', 'Wurf überlebt die gelöschte Anforderung', st, 'authenticated', $x$select count(*) from public.dice_rolls where who = 'UAT erfuellt' and request_id is null$x$, 'n=1');
  perform pg_temp.q('R498', 'ST: leert das Protokoll', st, 'authenticated', $x$delete from public.dice_rolls where who like 'UAT%'$x$, 'rows=5');

  -- v1.32: Zu- und Absagen
  perform pg_temp.q('R499', 'ST: Session für die Zusagen anlegen', st, 'authenticated', $x$insert into public.sessions(number, title) values (9501, 'UAT Termin')$x$, 'rows=1');
  perform pg_temp.q('R500', 'anon: kein Zugriff auf Zusagen', null, 'anon', $x$select count(*) from public.session_rsvps$x$, 'err');
  perform pg_temp.q('R501', 'ohne Profil: Zusage geben', nop, 'authenticated', $x$insert into public.session_rsvps(session_number, status) values (9501, 'yes')$x$, 'err');
  perform pg_temp.q('R502', 'Spieler: sagt zu', p1, 'authenticated', $x$insert into public.session_rsvps(session_number, status, note) values (9501, 'yes', 'UAT komme später')$x$, 'rows=1');
  perform pg_temp.q('R503', 'Spieler: ändert eigene Antwort', p1, 'authenticated', $x$update public.session_rsvps set status = 'maybe' where session_number = 9501$x$, 'rows=1');
  perform pg_temp.q('R504', 'Spieler: antwortet nicht im Namen eines anderen', p1, 'authenticated', format($x$insert into public.session_rsvps(session_number, user_id, status) values (9501, %L, 'no')$x$, p2), 'err');
  perform pg_temp.q('R505', 'Ungültiger Status wird abgelehnt', p2, 'authenticated', $x$insert into public.session_rsvps(session_number, status) values (9501, 'vielleicht')$x$, 'err');
  perform pg_temp.q('R506', 'Anmerkung über 200 Zeichen wird abgelehnt', p2, 'authenticated', $x$insert into public.session_rsvps(session_number, status, note) values (9501, 'no', repeat('x', 201))$x$, 'err');
  perform pg_temp.q('R507', 'Zweite Spielerin sagt ab', p2, 'authenticated', $x$insert into public.session_rsvps(session_number, status) values (9501, 'no')$x$, 'rows=1');
  perform pg_temp.q('R508', 'Alle Mitglieder sehen alle Antworten', p2, 'authenticated', $x$select count(*) from public.session_rsvps where session_number = 9501$x$, 'n=2');
  perform pg_temp.q('R513', 'ohne Profil: sieht keine Antworten', nop, 'authenticated', $x$select count(*) from public.session_rsvps$x$, 'n=0');
  perform pg_temp.q('R514', 'Desires bis 300 Zeichen werden gespeichert', p1, 'authenticated', $x$update public.session_rsvps set desires = repeat('x', 300) where session_number = 9501$x$, 'rows=1');
  perform pg_temp.q('R515', 'Desires über 300 Zeichen werden abgelehnt', p1, 'authenticated', $x$update public.session_rsvps set desires = repeat('x', 301) where session_number = 9501$x$, 'err');
  perform pg_temp.q('R516', 'Spieler: setzt Kanon-Kennzeichen nicht', p1, 'authenticated', $x$update public.wiki_pages set kanonisch = true where title = 'UAT neu'$x$, 'err');
  perform pg_temp.q('R517', 'Spieler: legt Seite nicht als kanonisch an', p1, 'authenticated', format($x$insert into public.wiki_pages(category_id, title, kanonisch) values (%L, 'UAT k', true)$x$, catpub), 'err');
  perform pg_temp.q('R518', 'Spieler: neue Seite ist nicht kanonisch (Standard)', p1, 'authenticated', format($x$insert into public.wiki_pages(category_id, title) values (%L, 'UAT k2') returning kanonisch$x$, catpub), 'rows=1');
  perform pg_temp.q('R519', 'ST: bestätigt eine Seite als kanonisch', st, 'authenticated', $x$update public.wiki_pages set kanonisch = true where title = 'UAT neu'$x$, 'rows=1');
  -- v1.53: Dokumente an Wiki-Seiten (scope 'wiki')
  perform pg_temp.q('R520', 'Spieler: Dokument mit sichtbarer Wiki-Seite verknüpfen', p1, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key, label) select %L, 'wiki', id::text, 'UAT-wiki' from public.wiki_pages where title = 'UAT hidden'$x$, d_pub), 'rows=1');
  perform pg_temp.q('R521', 'Spieler: Verknüpfung mit nicht vorhandener Wiki-Seite', p1, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key, label) values (%L, 'wiki', gen_random_uuid()::text, 'x')$x$, d_pub), 'err');
  perform pg_temp.q('R522', 'ST: legt versteckte Wiki-Seite an', st, 'authenticated', format($x$insert into public.wiki_pages(category_id, title, st_only) values (%L, 'UAT hidden4', true)$x$, catpub), 'rows=1');
  perform pg_temp.q('R523', 'ST: verknüpft Dokument mit versteckter Wiki-Seite', st, 'authenticated', format($x$insert into public.document_links(document_id, scope, node_key, label) select %L, 'wiki', id::text, 'UAT-wiki-h' from public.wiki_pages where title = 'UAT hidden4'$x$, d_pub), 'rows=1');
  perform pg_temp.q('R524', 'Spieler: sieht Verknüpfung der versteckten Seite nicht', p1, 'authenticated', $x$select count(*) from public.document_links where label = 'UAT-wiki-h'$x$, 'n=0');
  perform pg_temp.q('R525', 'Spieler: sieht Verknüpfung der sichtbaren Seite', p1, 'authenticated', $x$select count(*) from public.document_links where label = 'UAT-wiki'$x$, 'n=1');
  perform pg_temp.q('R526', 'Spieler: löscht Wiki-Verknüpfung der versteckten Seite nicht', p1, 'authenticated', $x$delete from public.document_links where label = 'UAT-wiki-h'$x$, 'rows=0');
  perform pg_temp.q('R527', 'Spieler: löst Wiki-Verknüpfung der sichtbaren Seite', p1, 'authenticated', $x$delete from public.document_links where label = 'UAT-wiki'$x$, 'rows=1');
  perform pg_temp.q('R528', 'ST: Wiki-Seite löschen räumt Verknüpfungen auf', st, 'authenticated', $x$delete from public.wiki_pages where title = 'UAT hidden4'$x$, 'rows=1');
  perform pg_temp.q('R529', 'Verknüpfungen der gelöschten Wiki-Seite sind weg', st, 'authenticated', $x$select count(*) from public.document_links where label = 'UAT-wiki-h'$x$, 'n=0');
  perform pg_temp.q('R509', 'Spieler: ändert fremde Antwort nicht', p1, 'authenticated', format($x$update public.session_rsvps set status = 'yes' where user_id = %L$x$, p2), 'rows=0');
  perform pg_temp.q('R510', 'Spieler: löscht fremde Antwort nicht', p1, 'authenticated', format($x$delete from public.session_rsvps where user_id = %L$x$, p2), 'rows=0');
  perform pg_temp.q('R511', 'Spieler: nimmt eigene Antwort zurück', p1, 'authenticated', $x$delete from public.session_rsvps where session_number = 9501$x$, 'rows=1');
  perform pg_temp.q('R512', 'ST: löscht eine Antwort', st, 'authenticated', $x$delete from public.session_rsvps where session_number = 9501$x$, 'rows=1');

  -- v1.53: Spieler Basic und Optional
  perform pg_temp.q('R520', 'ST: stuft Spieler 2 als optional ein', st, 'authenticated', format($x$update public.profiles set player_kind = 'optional' where id = %L$x$, p2), 'rows=1');
  perform pg_temp.q('R521', 'Optional: sieht die Session nicht', p2, 'authenticated', $x$select count(*) from public.sessions where number = 9501$x$, 'n=0');
  perform pg_temp.q('R522', 'Basic: sieht die Session', p1, 'authenticated', $x$select count(*) from public.sessions where number = 9501$x$, 'n=1');
  perform pg_temp.q('R523', 'Optional: sagt nicht zu, solange nicht hinzugefügt', p2, 'authenticated', $x$insert into public.session_rsvps(session_number, status) values (9501, 'yes')$x$, 'err');
  perform pg_temp.q('R524', 'Optional: fügt sich nicht selbst hinzu', p2, 'authenticated', format($x$insert into public.session_attendees(session_number, user_id) values (9501, %L)$x$, p2), 'err');
  perform pg_temp.q('R525', 'Basic: fügt niemanden hinzu', p1, 'authenticated', format($x$insert into public.session_attendees(session_number, user_id) values (9501, %L)$x$, p2), 'err');
  perform pg_temp.q('R526', 'ST: fügt Spieler 2 zur Session hinzu', st, 'authenticated', format($x$insert into public.session_attendees(session_number, user_id) values (9501, %L)$x$, p2), 'rows=1');
  perform pg_temp.q('R527', 'Optional: sieht die Session nach dem Hinzufügen', p2, 'authenticated', $x$select count(*) from public.sessions where number = 9501$x$, 'n=1');
  perform pg_temp.q('R528', 'Optional: sagt zu, wenn hinzugefügt', p2, 'authenticated', $x$insert into public.session_rsvps(session_number, status) values (9501, 'yes')$x$, 'rows=1');
  perform pg_temp.q('R529', 'Optional: ändert die eigene Art nicht', p2, 'authenticated', format($x$update public.profiles set player_kind = 'basic' where id = %L$x$, p2), 'err');
  perform pg_temp.q('R530', 'Basic: ändert die Art eines anderen nicht', p1, 'authenticated', format($x$update public.profiles set player_kind = 'basic' where id = %L$x$, p2), 'rows=0');
  perform pg_temp.q('R531', 'Optional: legt keine Session an', p2, 'authenticated', $x$insert into public.sessions(number, title) values (9502, 'UAT optional')$x$, 'err');
  perform pg_temp.q('R532', 'Optional: Zusagen anderer unsichtbar ohne Session', p2, 'authenticated', $x$select count(*) from public.session_attendees where session_number = 9501$x$, 'n=1');
  perform pg_temp.q('R533', 'ST: nimmt Spieler 2 wieder heraus', st, 'authenticated', format($x$delete from public.session_attendees where user_id = %L$x$, p2), 'rows=1');
  perform pg_temp.q('R534', 'Optional: sieht die Session nicht mehr', p2, 'authenticated', $x$select count(*) from public.sessions where number = 9501$x$, 'n=0');
  perform pg_temp.q('R535', 'Optional: sieht keine Zusagen der Session mehr', p2, 'authenticated', $x$select count(*) from public.session_rsvps where session_number = 9501$x$, 'n=0');

  perform pg_temp.q('R536', 'ST: setzt das Spieldatum der Session auf gestern', st, 'authenticated', $x$update public.sessions set play_date = (now() at time zone 'Europe/Berlin')::date - 1 where number = 9501$x$, 'rows=1');
  perform pg_temp.q('R537', 'Optional: sieht eine vergangene Session auch ohne Hinzufügen', p2, 'authenticated', $x$select count(*) from public.sessions where number = 9501$x$, 'n=1');
  perform pg_temp.q('R538', 'ST: setzt das Spieldatum auf morgen', st, 'authenticated', $x$update public.sessions set play_date = (now() at time zone 'Europe/Berlin')::date + 1 where number = 9501$x$, 'rows=1');
  perform pg_temp.q('R539', 'Optional: sieht eine geplante Session nicht', p2, 'authenticated', $x$select count(*) from public.sessions where number = 9501$x$, 'n=0');
  perform pg_temp.q('R540', 'ST: setzt das Spieldatum auf heute', st, 'authenticated', $x$update public.sessions set play_date = (now() at time zone 'Europe/Berlin')::date where number = 9501$x$, 'rows=1');
  perform pg_temp.q('R541', 'Optional: sieht die Session am Spieltag', p2, 'authenticated', $x$select count(*) from public.sessions where number = 9501$x$, 'n=1');
  -- v1.61: Kontoverwaltung
  perform pg_temp.q('R542', 'service_role darf Profile lesen und anlegen (account-admin)', null, 'postgres', $x$select count(*) from (select 1 where has_table_privilege('service_role','public.profiles','SELECT') and has_table_privilege('service_role','public.profiles','INSERT')) s$x$, 'n=1');

  -- v1.61: Sicherung wiederherstellen (restore_backup)
  perform pg_temp.q('R542', 'Spieler: darf keine Sicherung wiederherstellen', p1, 'authenticated', $x$select (public.restore_backup('{"format":"kbn-backup/1","tables":{}}'::jsonb, false)->>'applied')::boolean::int$x$, 'err');
  perform pg_temp.q('R543', 'anon: kein Zugriff auf restore_backup', null, 'anon', $x$select 1 from (select public.restore_backup('{"format":"kbn-backup/1","tables":{}}'::jsonb, false)) z$x$, 'err');
  perform pg_temp.q('R544', 'ST: Trockenlauf meldet 1 neue Wiki-Kategorie', st, 'authenticated', $x$select (public.restore_backup('{"format":"kbn-backup/1","tables":{"wiki_categories":[{"id":"abababab-abab-4bab-8bab-abababababab","name":"UAT Sicherung","st_only":false}]}}'::jsonb, false)->'tables'->'wiki_categories'->>'new')::int$x$, 'n=1');
  perform pg_temp.q('R545', 'ST: Trockenlauf hat nichts geschrieben', st, 'authenticated', $x$select count(*) from public.wiki_categories where name = 'UAT Sicherung'$x$, 'n=0');
  perform pg_temp.q('R546', 'ST: falsches Format wird abgelehnt', st, 'authenticated', $x$select (public.restore_backup('{"format":"anders"}'::jsonb, true))::text::int$x$, 'err');
  perform pg_temp.q('R547', 'ST: Einspielen legt die Kategorie an', st, 'authenticated', $x$select (public.restore_backup('{"format":"kbn-backup/1","tables":{"wiki_categories":[{"id":"abababab-abab-4bab-8bab-abababababab","name":"UAT Sicherung","st_only":false}]}}'::jsonb, true)->'tables'->'wiki_categories'->>'new')::int$x$, 'n=1');
  perform pg_temp.q('R548', 'ST: Kategorie ist danach da', st, 'authenticated', $x$select count(*) from public.wiki_categories where name = 'UAT Sicherung'$x$, 'n=1');
  perform pg_temp.q('R549', 'ST: zweiter Lauf zeigt keine Änderung mehr', st, 'authenticated', $x$select (public.restore_backup('{"format":"kbn-backup/1","tables":{"wiki_categories":[{"id":"abababab-abab-4bab-8bab-abababababab","name":"UAT Sicherung","st_only":false}]}}'::jsonb, false)->'tables'->'wiki_categories'->>'same')::int$x$, 'n=1');
  perform pg_temp.q('R550', 'ST: Fehler (unbekannter Autor) rollt alles zurück', st, 'authenticated', $x$select (public.restore_backup('{"format":"kbn-backup/1","tables":{"wiki_categories":[{"id":"cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd","name":"UAT Rollback","st_only":false}],"session_notes":[{"id":"efefefef-efef-4fef-8fef-efefefefefef","session_number":1,"author_id":"33333333-3333-3333-3333-333333333333","body":"x"}]}}'::jsonb, true))::text::int$x$, 'err');
  perform pg_temp.q('R551', 'ST: nach dem Fehler fehlt die zweite Kategorie', st, 'authenticated', $x$select count(*) from public.wiki_categories where name = 'UAT Rollback'$x$, 'n=0');
  perform pg_temp.q('R552', 'ST: profiles in der Datei ändern keine Rolle', st, 'authenticated', format($x$select (public.restore_backup(%L::jsonb, true)->'skipped')::text::int$x$, '{"format":"kbn-backup/1","tables":{"profiles":[{"id":"' || p1 || '","display_name":"X","role":"st"}]}}'), 'n=0|err');
  perform pg_temp.q('R553', 'Spieler 1 ist weiter Spieler', st, 'authenticated', format($x$select count(*) from public.profiles where id = %L and role = 'st'$x$, p1), 'n=0');

  -- Serverseitige Suche (1.66.0): Rechte der Tabellen gelten, Szenen nur für den ST
  insert into public.wiki_pages(category_id, title, body, created_by, updated_by) values (catst, 'Suchtest Nur ST', 'Quellenlage', st, st);
  insert into public.wiki_pages(category_id, title, body, created_by, updated_by) values (catpub, 'Suchtest Offen', 'Die Häuser am Hafen', st, st);
  insert into public.private_notes(owner_id, title, body) values (p1, 'Suchtest Notiz Eins', 'b'), (p2, 'Suchtest Notiz Zwei', 'b');
  insert into public.scenes(position, title) values (1, 'Suchtest Szene A'), (2, 'Suchtest Szene B');
  perform pg_temp.q('R601', 'Suche: Spieler findet eigene private Notiz', p1, 'authenticated', $x$select count(*) from public.search_all('Suchtest Eins') where grp = 'Private Notizen'$x$, 'n=1');
  perform pg_temp.q('R602', 'Suche: Spieler findet fremde private Notiz nicht', p1, 'authenticated', $x$select count(*) from public.search_all('Suchtest Zwei') where grp = 'Private Notizen'$x$, 'n=0');
  perform pg_temp.q('R603', 'Suche: Spieler findet ST-Wiki-Seite nicht', p1, 'authenticated', $x$select count(*) from public.search_all('Quellenlage') where grp = 'Wiki'$x$, 'n=0');
  perform pg_temp.q('R604', 'Suche: ST findet ST-Wiki-Seite', st, 'authenticated', $x$select count(*) from public.search_all('Quellenlage') where grp = 'Wiki'$x$, 'n=1');
  perform pg_temp.q('R605', 'Suche: Spieler findet keine Szenen', p1, 'authenticated', $x$select count(*) from public.search_all('Suchtest Szene') where grp = 'Szenen'$x$, 'n=0');
  perform pg_temp.q('R606', 'Suche: ST findet Szenen', st, 'authenticated', $x$select count(*) from public.search_all('Suchtest Szene') where grp = 'Szenen'$x$, 'n=2');
  perform pg_temp.q('R607', 'Suche: ein Zeichen liefert nichts', p1, 'authenticated', $x$select count(*) from public.search_all('u')$x$, 'n=0');
  perform pg_temp.q('R608', 'Suche: anonym darf nicht aufrufen', p1, 'anon', $x$select count(*) from public.search_all('Suchtest')$x$, 'err');
  perform pg_temp.q('R609', 'Suche: Sonderzeichen brechen die Anfrage nicht', p1, 'authenticated', $x$select count(*) from public.search_all('a& | ( x:* ! ''')$x$, 'n=0|n=1|n=2|n=3|n=4|n=5|n=6|n=7|n=8|n=9');
  perform pg_temp.q('R610', 'Suche: Wortanfang findet (Teil eines Wortes)', st, 'authenticated', $x$select count(*) from public.search_all('Suchtest Szen') where grp = 'Szenen'$x$, 'n=2');
  perform pg_temp.q('R611', 'Suche: höchstens per_group Treffer je Gruppe', st, 'authenticated', $x$select count(*) from public.search_all('Suchtest', 1) where grp = 'Szenen'$x$, 'n=1');
  perform pg_temp.q('R612', 'Suche: Wortstamm findet Mehrzahl (Haus findet Häuser)', p1, 'authenticated', $x$select count(*) from public.search_all('Haus Hafen') where title = 'Suchtest Offen'$x$, 'n=1');
  perform pg_temp.q('R613', 'Suche: Gesamtzahl je Gruppe wird mitgeliefert', st, 'authenticated', $x$select max(total) from public.search_all('Suchtest', 1) where grp = 'Szenen'$x$, 'n=2');
  -- Suche nach ST-Karten-Figuren (1.88.0): nur Storyteller, Archivierte nie, Umlaut-Faltung, Spielerkarte für alle Mitglieder
  insert into public.st_figures(id, name, label, clan, notes) values ('uat-s1', 'Suchtest Müller', 'Müllerchen', 'Ventrue', 'Hafenmeisterin'), ('uat-s2', 'Suchtest Archiv', '', '', '');
  update public.st_figures set archived_at = now() where id = 'uat-s2';
  insert into public.player_map_nodes(label, description) values ('Suchtest Knoten', 'Spielerwissen');
  perform pg_temp.q('R614', 'Suche: ST findet ST-Figur', st, 'authenticated', $x$select count(*) from public.search_all('Suchtest Müller') where grp = 'ST-Karte'$x$, 'n=1');
  perform pg_temp.q('R615', 'Suche: ST findet ST-Figur über Teilnamen und Notiz', st, 'authenticated', $x$select count(*) from public.search_all('Hafenmeister') where grp = 'ST-Karte'$x$, 'n=1');
  perform pg_temp.q('R616', 'Suche: ST findet ST-Figur mit ue statt ü', st, 'authenticated', $x$select count(*) from public.search_all('Suchtest Mueller') where grp = 'ST-Karte'$x$, 'n=1');
  perform pg_temp.q('R617', 'Suche: archivierte ST-Figur wird nicht gefunden', st, 'authenticated', $x$select count(*) from public.search_all('Suchtest Archiv') where grp = 'ST-Karte'$x$, 'n=0');
  perform pg_temp.q('R618', 'Suche: Spieler findet keine ST-Figur (Name)', p1, 'authenticated', $x$select count(*) from public.search_all('Suchtest Müller')$x$, 'n=0');
  perform pg_temp.q('R619', 'Suche: Spieler findet keine ST-Figur (Notiz)', p1, 'authenticated', $x$select count(*) from public.search_all('Hafenmeisterin') where grp = 'ST-Karte'$x$, 'n=0');
  perform pg_temp.q('R620', 'Suche: Spieler findet Knoten der Spielerkarte', p1, 'authenticated', $x$select count(*) from public.search_all('Suchtest Knoten') where grp = 'Spielerkarte'$x$, 'n=1');
  perform pg_temp.q('R621', 'Suche: Spielerkarte zeigt dem Spieler keine ST-Figuren der Gruppe ST-Karte', p1, 'authenticated', $x$select count(*) from public.search_all('Suchtest') where grp = 'ST-Karte'$x$, 'n=0');

  -- Session für die Übersicht (1.122.0): nur der ST setzt die Auswahl
  insert into public.sessions(number, title) values (9601, 'Übersichtstest');
  perform pg_temp.q('R622', 'Spieler: ändert Titel, die Auswahl bleibt aus', p1, 'authenticated', $x$update public.sessions set title = 'Übersichtstest', on_overview = true where number = 9601 returning 1$x$, 'rows=1');
  perform pg_temp.q('R623', 'Spieler konnte die Session nicht auf die Übersicht setzen', null, 'postgres', $x$select count(*) from public.sessions where number = 9601 and on_overview$x$, 'n=0');
  perform pg_temp.q('R624', 'ST: setzt Session auf die Übersicht', st, 'authenticated', $x$update public.sessions set on_overview = true where number = 9601 returning 1$x$, 'rows=1');
  perform pg_temp.q('R625', 'Spieler: kann die Auswahl des ST nicht zurücknehmen', p1, 'authenticated', $x$update public.sessions set on_overview = false where number = 9601 returning 1$x$, 'rows=1');
  perform pg_temp.q('R626', 'Auswahl des ST blieb bestehen', null, 'postgres', $x$select count(*) from public.sessions where number = 9601 and on_overview$x$, 'n=1');

  -- Push (1.68.0)
  perform pg_temp.q('R542', 'Basic: meldet ein Gerät für Push an', p1, 'authenticated', $x$select count(*) from (select public.push_subscribe('https://updates.push.services.mozilla.com/ep1-aaaaaaaaaaaaaaaa', 'P256dhP256dhP256dhP256dh', 'AuthAuthAuth', 'UAT')) s$x$, 'n=1');
  perform pg_temp.q('R543', 'Optional: meldet ein zweites Gerät an', p2, 'authenticated', $x$select count(*) from (select public.push_subscribe('https://updates.push.services.mozilla.com/ep2-aaaaaaaaaaaaaaaa', 'P256dhP256dhP256dhP256dh', 'AuthAuthAuth', 'UAT')) s$x$, 'n=1');
  perform pg_temp.q('R544', 'Basic: sieht nur das eigene Gerät', p1, 'authenticated', $x$select count(*) from public.push_subscriptions$x$, 'n=1');
  perform pg_temp.q('R545', 'Optional: übernimmt das Gerät von Spieler 1 (gleicher Endpunkt)', p2, 'authenticated', $x$select count(*) from (select public.push_subscribe('https://updates.push.services.mozilla.com/ep1-aaaaaaaaaaaaaaaa', 'P256dhP256dhP256dhP256dh', 'AuthAuthAuth', 'UAT')) s$x$, 'n=1');
  perform pg_temp.q('R546', 'Basic: hat nach der Übernahme kein Gerät mehr', p1, 'authenticated', $x$select count(*) from public.push_subscriptions$x$, 'n=0');
  perform pg_temp.q('R547', 'Optional: sieht beide eigenen Geräte', p2, 'authenticated', $x$select count(*) from public.push_subscriptions$x$, 'n=2');
  perform pg_temp.q('R548', 'Optional: legt kein Gerät direkt an (nur über push_subscribe)', p2, 'authenticated', $x$insert into public.push_subscriptions(user_id, endpoint, p256dh, auth) values (auth.uid(), 'https://updates.push.services.mozilla.com/direkt-aaaaaaaaaaaaaaaa', 'P256dhP256dhP256dhP256dh', 'AuthAuthAuth')$x$, 'err');
  perform pg_temp.q('R549', 'Anonym: meldet kein Gerät an', null, 'anon', $x$select count(*) from (select public.push_subscribe('https://updates.push.services.mozilla.com/ep3-aaaaaaaaaaaaaaaa', 'P256dhP256dhP256dhP256dh', 'AuthAuthAuth', 'UAT')) s$x$, 'err');
  perform pg_temp.q('R550', 'Konto ohne Profil: meldet kein Gerät an', nop, 'authenticated', $x$select count(*) from (select public.push_subscribe('https://updates.push.services.mozilla.com/ep3-aaaaaaaaaaaaaaaa', 'P256dhP256dhP256dhP256dh', 'AuthAuthAuth', 'UAT')) s$x$, 'err');
  perform pg_temp.q('R551', 'ST: sieht Geräte anderer nicht', st, 'authenticated', $x$select count(*) from public.push_subscriptions$x$, 'n=0');
  perform pg_temp.q('R552', 'Spieler: ruft push_recipients nicht auf', p1, 'authenticated', $x$select count(*) from public.push_recipients(9501, null)$x$, 'err');
  perform pg_temp.q('R553', 'service_role darf push_recipients ausführen', null, 'postgres', $x$select has_function_privilege('service_role', 'public.push_recipients(int,uuid)', 'EXECUTE')::int$x$, 'n=1');
  perform pg_temp.q('R554', 'Empfänger der Session am Spieltag: beide Geräte von Spieler 2', null, 'postgres', $x$select count(*) from public.push_recipients(9501, null)$x$, 'n=2');
  perform pg_temp.q('R555', 'Absender wird ausgenommen', null, 'postgres', format($x$select count(*) from public.push_recipients(9501, %L)$x$, p2), 'n=0');
  perform pg_temp.q('R556', 'Optional: löscht das eigene Gerät', p2, 'authenticated', $x$delete from public.push_subscriptions where endpoint like '%ep2-%'$x$, 'rows=1');
  perform pg_temp.q('R557', 'service_role darf Geräte lesen und löschen', null, 'postgres', $x$select (has_table_privilege('service_role','public.push_subscriptions','SELECT') and has_table_privilege('service_role','public.push_subscriptions','DELETE'))::int$x$, 'n=1');

  -- v1.86: ST-Karte (Figuren, Beziehungen, Abgleich) nur für den ST. Alle Namen sind erfunden.
  perform pg_temp.q('R800', 'ST: legt eine Figur an', st, 'authenticated', $x$insert into public.st_figures(id, name, notes) values ('uat-f1', 'UAT Figur Eins', 'geheim'), ('uat-f2', 'UAT Figur Zwei', ''), ('uat-f3', 'UAT Figur Drei', '')$x$, 'rows=3');
  perform pg_temp.q('R801', 'ST: legt Beziehungen an (Figur zu Figur, Figur zu Ort)', st, 'authenticated', $x$insert into public.st_relations(id, from_ids, to_ids, to_texts) values ('uat-r1', '{uat-f1}', '{uat-f2}', '{}'), ('uat-r2', '{uat-f2}', '{}', '{UAT Hafen}'), ('uat-r3', '{uat-f1}', '{uat-f2,uat-f3}', '{}')$x$, 'rows=3');
  perform pg_temp.q('R802', 'Beziehung zu unbekannter Figur wird abgelehnt', st, 'authenticated', $x$insert into public.st_relations(from_ids, to_ids) values ('{uat-f1}', '{uat-gibtsnicht}')$x$, 'err:23503');
  perform pg_temp.q('R803', 'Beziehung ohne Ende wird abgelehnt', st, 'authenticated', $x$insert into public.st_relations(from_ids) values ('{uat-f1}')$x$, 'err:23514');
  perform pg_temp.q('R804', 'Spieler: liest st_figures nicht', p1, 'authenticated', $x$select count(*) from public.st_figures$x$, 'n=0');
  perform pg_temp.q('R805', 'ohne Profil: liest st_figures nicht', nop, 'authenticated', $x$select count(*) from public.st_figures$x$, 'n=0');
  perform pg_temp.q('R806', 'anon: kein Zugriff auf st_figures', null, 'anon', $x$select count(*) from public.st_figures$x$, 'err:42501');
  perform pg_temp.q('R807', 'Spieler: liest st_relations nicht', p1, 'authenticated', $x$select count(*) from public.st_relations$x$, 'n=0');
  perform pg_temp.q('R808', 'ohne Profil: liest st_relations nicht', nop, 'authenticated', $x$select count(*) from public.st_relations$x$, 'n=0');
  perform pg_temp.q('R809', 'anon: kein Zugriff auf st_relations', null, 'anon', $x$select count(*) from public.st_relations$x$, 'err:42501');
  perform pg_temp.q('R810', 'Spieler: liest st_sync_state nicht', p1, 'authenticated', $x$select count(*) from public.st_sync_state$x$, 'n=0');
  perform pg_temp.q('R811', 'ohne Profil: liest st_sync_state nicht', nop, 'authenticated', $x$select count(*) from public.st_sync_state$x$, 'n=0');
  perform pg_temp.q('R812', 'anon: kein Zugriff auf st_sync_state', null, 'anon', $x$select count(*) from public.st_sync_state$x$, 'err:42501');
  perform pg_temp.q('R813', 'Spieler: liest st_sync_log nicht', p1, 'authenticated', $x$select count(*) from public.st_sync_log$x$, 'n=0');
  perform pg_temp.q('R814', 'ohne Profil: liest st_sync_log nicht', nop, 'authenticated', $x$select count(*) from public.st_sync_log$x$, 'n=0');
  perform pg_temp.q('R815', 'anon: kein Zugriff auf st_sync_log', null, 'anon', $x$select count(*) from public.st_sync_log$x$, 'err:42501');
  perform pg_temp.q('R816', 'Spieler: legt keine Figur an', p1, 'authenticated', $x$insert into public.st_figures(name) values ('UAT Unbefugt')$x$, 'err:42501');
  perform pg_temp.q('R817', 'Spieler: ändert keine Figur', p1, 'authenticated', $x$update public.st_figures set notes = 'x'$x$, 'rows=0');
  perform pg_temp.q('R818', 'Spieler: legt keine Beziehung an', p1, 'authenticated', $x$insert into public.st_relations(from_texts, to_texts) values ('{a}', '{b}')$x$, 'err:42501');
  perform pg_temp.q('R819', 'Spieler: ändert keine Beziehung', p1, 'authenticated', $x$update public.st_relations set description = 'x'$x$, 'rows=0');
  perform pg_temp.q('R820', 'Spieler: findet Figuren nicht über die Suche', p1, 'authenticated', $x$select count(*) from public.search_all('UAT Figur', 50)$x$, 'n=0');
  perform pg_temp.q('R821', 'Spieler: Export-Funktion gesperrt', p1, 'authenticated', $x$select count(*) from public.st_sync_export() e where e is not null$x$, 'err:42501');
  perform pg_temp.q('R822', 'Spieler: Schreib-Funktion gesperrt', p1, 'authenticated', $x$select count(*) from public.st_sync_apply('{}') e where e is not null$x$, 'err:42501');
  perform pg_temp.q('R823', 'anon: Export-Funktion gesperrt', null, 'anon', $x$select count(*) from public.st_sync_export() e where e is not null$x$, 'err:42501');
  perform pg_temp.q('R824', 'ST: auch der ST ruft die Abgleich-Funktionen nicht direkt auf', st, 'authenticated', $x$select count(*) from public.st_sync_export() e where e is not null$x$, 'err:42501');
  perform pg_temp.q('R825', 'ST: kein endgültiges Löschen von Figuren', st, 'authenticated', $x$delete from public.st_figures where id = 'uat-f1'$x$, 'err:42501');
  perform pg_temp.q('R826', 'ST: kein endgültiges Löschen von Beziehungen', st, 'authenticated', $x$delete from public.st_relations where id = 'uat-r1'$x$, 'err:42501');
  perform pg_temp.q('R827', 'Karten nicht in Realtime (Löschmeldungen gingen an alle)', null, 'postgres', $x$select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and tablename like 'st\_%'$x$, 'n=0');
  perform pg_temp.q('R828', 'ST: archiviert Figur Zwei', st, 'authenticated', $x$update public.st_figures set archived_at = now() where id = 'uat-f2'$x$, 'rows=1');
  perform pg_temp.q('R829', 'Beziehungen der Figur sind mit archiviert', st, 'authenticated', $x$select count(*) from public.st_relations where archived_with = 'uat-f2'$x$, 'n=3');
  perform pg_temp.q('R830', 'ST: archiviert auch Figur Drei', st, 'authenticated', $x$update public.st_figures set archived_at = now() where id = 'uat-f3'$x$, 'rows=1');
  perform pg_temp.q('R831', 'ST: holt Figur Zwei zurück', st, 'authenticated', $x$update public.st_figures set archived_at = null where id = 'uat-f2'$x$, 'rows=1');
  perform pg_temp.q('R832', 'Beziehungen sind zurück, außer der zur noch archivierten Figur Drei', st, 'authenticated', $x$select count(*) from public.st_relations where archived_at is null and id like 'uat-r%'$x$, 'n=2');
  perform pg_temp.q('R833', 'Abgleich: legt Figur und Beziehung an und protokolliert', null, 'service_role', $x$select (public.st_sync_apply('{"format":"kbn-st-karte/1","figures":[{"id":"uat-f9","expect":null,"set":{"name":"UAT Neun","tags":["Kine"]}}],"relations":[{"id":"uat-r9","expect":null,"set":{"from_ids":["uat-f9"],"to_texts":["UAT Kai"],"direction":"mutual"}}],"log":[{"kind":"figure","target":"uat-f9","field":"status","winner":"brain","won_value":"Tot","lost_value":"Aktiv"}],"summary":{"warnungen":[]}}')->>'written')::int$x$, 'n=2');
  perform pg_temp.q('R834', 'ST: sieht das Protokoll', st, 'authenticated', $x$select count(*) from public.st_sync_log where lost_value = 'Aktiv'$x$, 'n=1');
  perform pg_temp.q('R835', 'ST: sieht den letzten Lauf', st, 'authenticated', $x$select count(*) from public.st_sync_state$x$, 'n=1');
  perform pg_temp.q('R836', 'Abgleich: veralteter Stand bricht ab', null, 'service_role', $x$select (public.st_sync_apply('{"format":"kbn-st-karte/1","figures":[{"id":"uat-f1","expect":"2020-01-01T00:00:00Z","set":{"name":"Falsch"}}]}')->>'written')::int$x$, 'err:40001');
  perform pg_temp.q('R837', 'Abgleich: Anlegen einer vorhandenen Figur bricht ab', null, 'service_role', $x$select (public.st_sync_apply('{"format":"kbn-st-karte/1","figures":[{"id":"uat-f1","expect":null,"set":{"name":"Falsch"}}]}')->>'written')::int$x$, 'err:40001');
  perform pg_temp.q('R838', 'Abgleich: falsches Format wird abgelehnt', null, 'service_role', $x$select (public.st_sync_apply('{"figures":[]}')->>'written')::int$x$, 'err:22023');
  perform pg_temp.q('R839', 'service_role liest Beziehungen nur über die Funktion', null, 'service_role', $x$select count(*) from public.st_relations$x$, 'err:42501');
  perform pg_temp.q('R840', 'Sicherung enthält die ST-Karte', st, 'authenticated', $x$select (public.restore_backup('{"format":"kbn-backup/1","tables":{"st_figures":[{"id":"uat-b1","name":"UAT Sicherung"}]}}'::jsonb, false)->'tables'->'st_figures'->>'new')::int$x$, 'n=1');

  -- v1.95: gespeicherte Anordnungen der ST-Karte nur für den ST. Alle Namen sind erfunden.
  perform pg_temp.q('R850', 'ST: legt eine Anordnung an', st, 'authenticated', $x$insert into public.st_layouts(label, title, positions) values ('UAT Anordnung', 'Test', '{"UAT Figur Eins":[1,2]}')$x$, 'rows=1');
  perform pg_temp.q('R851', 'ST: liest sie', st, 'authenticated', $x$select count(*) from public.st_layouts$x$, 'n=1');
  perform pg_temp.q('R852', 'ST: überschreibt sie', st, 'authenticated', $x$update public.st_layouts set positions = '{"UAT Figur Eins":[3,4]}' where label = 'UAT Anordnung'$x$, 'rows=1');
  perform pg_temp.q('R853', 'ST: kann keine löschen', st, 'authenticated', $x$delete from public.st_layouts$x$, 'err');
  perform pg_temp.q('R854', 'Positionen müssen ein Objekt sein', st, 'authenticated', $x$insert into public.st_layouts(label, positions) values ('UAT Liste', '[1]')$x$, 'err:23514');
  perform pg_temp.q('R855', 'Spieler: liest keine Anordnung', p1, 'authenticated', $x$select count(*) from public.st_layouts$x$, 'n=0');
  perform pg_temp.q('R856', 'Spieler: legt keine an', p1, 'authenticated', $x$insert into public.st_layouts(label) values ('UAT Spieler')$x$, 'err');
  perform pg_temp.q('R857', 'Spieler: ändert keine', p1, 'authenticated', $x$update public.st_layouts set title = 'x'$x$, 'rows=0|err');
  perform pg_temp.q('R858', 'anon: liest keine Anordnung', null, 'anon', $x$select count(*) from public.st_layouts$x$, 'err');
  perform pg_temp.q('R859', 'Sicherung enthält die Anordnungen', st, 'authenticated', $x$select (public.restore_backup('{"format":"kbn-backup/1","tables":{"st_layouts":[{"label":"UAT Sicherung","positions":{}}]}}'::jsonb, false)->'tables'->'st_layouts'->>'new')::int$x$, 'n=1');

  -- v1.125: Private ST-Zusammenfassung je Session
  perform pg_temp.q('R860', 'ST: legt eine private Zusammenfassung an', st, 'authenticated', $x$insert into public.session_st_notes(session_number, body) values (1, 'UAT geheim')$x$, 'rows=1');
  perform pg_temp.q('R861', 'ST: liest sie', st, 'authenticated', $x$select count(*) from public.session_st_notes$x$, 'n=1');
  perform pg_temp.q('R862', 'ST: ändert sie', st, 'authenticated', $x$update public.session_st_notes set body = 'UAT geheim 2' where session_number = 1$x$, 'rows=1');
  perform pg_temp.q('R863', 'Spieler: liest keine', p1, 'authenticated', $x$select count(*) from public.session_st_notes$x$, 'n=0');
  perform pg_temp.q('R864', 'Spieler: legt keine an', p1, 'authenticated', $x$insert into public.session_st_notes(session_number, body) values (2, 'UAT Spieler')$x$, 'err');
  perform pg_temp.q('R865', 'Spieler: ändert keine', p1, 'authenticated', $x$update public.session_st_notes set body = 'x'$x$, 'rows=0|err');
  perform pg_temp.q('R866', 'Spieler: löscht keine', p1, 'authenticated', $x$delete from public.session_st_notes$x$, 'rows=0|err');
  perform pg_temp.q('R867', 'anon: liest keine', null, 'anon', $x$select count(*) from public.session_st_notes$x$, 'err');
  perform pg_temp.q('R868', 'Sicherung enthält die Tabelle', st, 'authenticated', $x$select (public.restore_backup('{"format":"kbn-backup/1","tables":{"session_st_notes":[{"session_number":9,"body":"UAT"}]}}'::jsonb, false)->'tables'->'session_st_notes'->>'new')::int$x$, 'n=1');
  perform pg_temp.q('R869', 'ST: löscht sie', st, 'authenticated', $x$delete from public.session_st_notes where session_number = 1$x$, 'rows=1');

  -- v1.80: Würfeln nur für eigene Charaktere, verborgenes Testkonto
  perform pg_temp.q('R700', 'Spieler: Wurf ohne Charakter', p1, 'authenticated', $x$insert into public.dice_rolls(who, pool, normal_dice) values ('UAT frei', 1, '{6}')$x$, 'err');
  perform pg_temp.q('R701', 'Spieler: Wurf für eigenen Charakter', p1, 'authenticated', format($x$insert into public.dice_rolls(character_id, who, pool, normal_dice) values (%L, 'UAT eigen', 1, '{6}')$x$, ch1), 'rows=1');
  perform pg_temp.q('R702', 'Spieler: ändert fremden Charakter nicht', p2, 'authenticated', format($x$update public.characters set name = 'UAT Fremd' where id = %L$x$, ch1), 'rows=0');
  perform pg_temp.q('R720', 'Spieler 2: würfelt für den eigenen Charakter', p2, 'authenticated', format($x$insert into public.dice_rolls(character_id, who, pool, normal_dice) values (%L, 'UAT p2', 1, '{6}')$x$, ch2), 'rows=1');
  perform pg_temp.q('R703', 'ST: verbirgt Spieler 2', st, 'authenticated', format($x$update public.profiles set hidden = true where id = %L$x$, p2), 'rows=1');
  perform pg_temp.q('R704', 'Spieler 1: sieht das Profil von Spieler 2 nicht', p1, 'authenticated', format($x$select count(*) from public.profiles where id = %L$x$, p2), 'n=0');
  perform pg_temp.q('R705', 'Verborgener Spieler 2: sieht sich selbst', p2, 'authenticated', format($x$select count(*) from public.profiles where id = %L$x$, p2), 'n=1');
  perform pg_temp.q('R706', 'ST: sieht das verborgene Profil', st, 'authenticated', format($x$select count(*) from public.profiles where id = %L$x$, p2), 'n=1');
  perform pg_temp.q('R707', 'Spieler 1: sieht die Charaktere von Spieler 2 nicht', p1, 'authenticated', format($x$select count(*) from public.characters where owner_id = %L$x$, p2), 'n=0');
  perform pg_temp.q('R708', 'Spieler 1: sieht die Würfe von Spieler 2 nicht', p1, 'authenticated', format($x$select count(*) from public.dice_rolls where user_id = %L$x$, p2), 'n=0');
  perform pg_temp.q('R709', 'Spieler 1: sieht die Notizen von Spieler 2 nicht', p1, 'authenticated', format($x$select count(*) from public.session_notes where author_id = %L$x$, p2), 'n=0');
  perform pg_temp.q('R710', 'Spieler 1: sieht die Zusagen von Spieler 2 nicht', p1, 'authenticated', format($x$select count(*) from public.session_rsvps where user_id = %L$x$, p2), 'n=0');
  perform pg_temp.q('R711', 'ST: sieht die Würfe von Spieler 2', st, 'authenticated', format($x$select count(*) from public.dice_rolls where user_id = %L$x$, p2), 'n=1');
  perform pg_temp.q('R712', 'Verborgener Spieler 2: sieht die eigenen Würfe weiter', p2, 'authenticated', format($x$select count(*) from public.dice_rolls where user_id = %L$x$, p2), 'n=1');
  perform pg_temp.q('R713', 'Spieler: verbirgt niemanden', p1, 'authenticated', format($x$update public.profiles set hidden = true where id = %L$x$, p1), 'err');
  perform pg_temp.q('R714', 'Verborgener Spieler: macht sich nicht sichtbar', p2, 'authenticated', format($x$update public.profiles set hidden = false where id = %L$x$, p2), 'err');
  perform pg_temp.q('R718', 'Vorbereitung Push: Gerät von Spieler 1 (Basic)', null, 'postgres', format($x$insert into public.push_subscriptions(user_id, endpoint, p256dh, auth) values (%L, 'https://updates.push.services.mozilla.com/ep9-aaaaaaaaaaaaaaaa', 'P256dhP256dhP256dhP256dh', 'AuthAuthAuth')$x$, p1), 'rows=1');
  perform pg_temp.q('R719', 'Push: Meldung eines sichtbaren Absenders erreicht Spieler 1', null, 'postgres', format($x$select count(*) from public.push_recipients(9501, null) r where r.user_id = %L$x$, p1), 'n=1');
  perform pg_temp.q('R715', 'Push: Meldung des verborgenen Spielers geht nur an den ST', null, 'postgres', format($x$select count(*) from public.push_recipients(9501, %L) r join public.profiles p on p.id = r.user_id where p.role <> 'st'$x$, p2), 'n=0');
  perform pg_temp.q('R716', 'ST: macht Spieler 2 wieder sichtbar', st, 'authenticated', format($x$update public.profiles set hidden = false where id = %L$x$, p2), 'rows=1');
  perform pg_temp.q('R717', 'Spieler 1: sieht Spieler 2 wieder', p1, 'authenticated', format($x$select count(*) from public.profiles where id = %L$x$, p2), 'n=1');

  -- v1.97: keine Rechte TRUNCATE/REFERENCES/TRIGGER für anon und authenticated; Triggerfunktion nicht aufrufbar
  perform pg_temp.q('R870', 'Härtung: anon/authenticated ohne TRUNCATE, REFERENCES, TRIGGER auf public-Tabellen', null, 'postgres', $x$select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join (values ('anon'), ('authenticated')) r(rolle) where n.nspname = 'public' and c.relkind in ('r', 'p') and (has_table_privilege(r.rolle, c.oid, 'truncate') or has_table_privilege(r.rolle, c.oid, 'references') or has_table_privilege(r.rolle, c.oid, 'trigger'))$x$, 'n=0');
  perform pg_temp.q('R871', 'Härtung: Triggerfunktion wiki_pages_guard_visibility nicht für anon/authenticated aufrufbar', null, 'postgres', $x$select count(*) from (values ('anon'), ('authenticated')) r(rolle) where has_function_privilege(r.rolle, 'public.wiki_pages_guard_visibility()'::regprocedure, 'execute')$x$, 'n=0');

  -- v1.99: Browserfehler. Spieler melden eigene Fehler, nur der ST liest und löscht. Alle Texte sind erfunden.
  perform pg_temp.q('R872', 'Spieler: meldet einen eigenen Browserfehler', p1, 'authenticated', $x$insert into public.client_errors(kind, message, route) values ('error', 'UAT Fehler Eins', '#/sessions')$x$, 'rows=1');
  perform pg_temp.q('R873', 'Spieler: kann nicht im Namen anderer melden', p1, 'authenticated', format($x$insert into public.client_errors(user_id, kind, message) values (%L, 'error', 'UAT fremd')$x$, p2), 'err');
  perform pg_temp.q('R874', 'Spieler: liest keine Browserfehler, auch nicht die eigenen', p1, 'authenticated', $x$select count(*) from public.client_errors$x$, 'n=0');
  perform pg_temp.q('R875', 'ST: liest die Browserfehler', st, 'authenticated', $x$select count(*) from public.client_errors where message = 'UAT Fehler Eins'$x$, 'n=1');
  perform pg_temp.q('R876', 'anon: meldet und liest nichts', null, 'anon', $x$insert into public.client_errors(kind, message) values ('error', 'UAT anon')$x$, 'err');
  perform pg_temp.q('R877', 'Ungültige Art wird abgelehnt', p1, 'authenticated', $x$insert into public.client_errors(kind, message) values ('foo', 'UAT x')$x$, 'err:23514');
  perform pg_temp.q('R878', 'Höchstens 60 Meldungen je Person und Stunde', p2, 'authenticated', $x$insert into public.client_errors(kind, message) select 'error', 'UAT Flut ' || g from generate_series(1, 70) g$x$, 'rows=60');
  perform pg_temp.q('R879', 'Spieler: löscht keine Meldung', p1, 'authenticated', $x$delete from public.client_errors$x$, 'rows=0|err');
  perform pg_temp.q('R880', 'ST: löscht Meldungen', st, 'authenticated', $x$delete from public.client_errors where message like 'UAT Flut%'$x$, 'rows=60');

  -- v1.114: Verlauf versteckter Stände, Kanon-Kennzeichen, is_pc beim Anlegen, Zeitstempel der Browserfehler, Push-Dienste. Alle Texte sind erfunden.
  perform pg_temp.q('R881', 'ST: legt eine versteckte Seite an', st, 'authenticated', format($x$insert into public.wiki_pages(category_id, title, body, st_only) values (%L, 'UAT Stand', 'UAT nur ST', true)$x$, catpub), 'rows=1');
  perform pg_temp.q('R882', 'ST: ändert Text und gibt frei', st, 'authenticated', $x$update public.wiki_pages set body = 'UAT offen', st_only = false where title = 'UAT Stand'$x$, 'rows=1');
  perform pg_temp.q('R883', 'Spieler: sieht die Seite', p1, 'authenticated', $x$select count(*) from public.wiki_pages where title = 'UAT Stand'$x$, 'n=1');
  perform pg_temp.q('R884', 'Spieler: sieht den versteckt gespeicherten Stand nicht', p1, 'authenticated', $x$select count(*) from public.wiki_page_versions where title = 'UAT Stand'$x$, 'n=0');
  perform pg_temp.q('R885', 'ST: sieht ihn', st, 'authenticated', $x$select count(*) from public.wiki_page_versions where body = 'UAT nur ST'$x$, 'n=1');
  perform pg_temp.q('R886', 'ST: ändert die offene Seite', st, 'authenticated', $x$update public.wiki_pages set body = 'UAT offen 2' where title = 'UAT Stand'$x$, 'rows=1');
  perform pg_temp.q('R887', 'Spieler: sieht den offen gespeicherten Stand', p1, 'authenticated', $x$select count(*) from public.wiki_page_versions where title = 'UAT Stand' and body = 'UAT offen'$x$, 'n=1');
  insert into public.wiki_pages(category_id, title, body, created_by, updated_by) values (catst, 'UAT Umzug', 'UAT nur ST', st, st);
  perform pg_temp.q('R888', 'ST: verschiebt eine Seite aus einer ST-Kategorie und ändert sie', st, 'authenticated', format($x$update public.wiki_pages set category_id = %L, body = 'UAT verschoben' where title = 'UAT Umzug'$x$, catpub), 'rows=1');
  perform pg_temp.q('R889', 'Spieler: sieht den Stand aus der ST-Kategorie nicht', p1, 'authenticated', $x$select count(*) from public.wiki_page_versions where title = 'UAT Umzug'$x$, 'n=0');
  perform pg_temp.q('R890', 'ST: bestätigt die Seite', st, 'authenticated', $x$update public.wiki_pages set kanonisch = true where title = 'UAT Stand'$x$, 'rows=1');
  perform pg_temp.q('R891', 'ST: eigene Änderung lässt die Bestätigung stehen', st, 'authenticated', $x$update public.wiki_pages set body = 'UAT offen 3' where title = 'UAT Stand'$x$, 'rows=1');
  perform pg_temp.q('R892', 'Seite ist bestätigt', st, 'authenticated', $x$select count(*) from public.wiki_pages where title = 'UAT Stand' and kanonisch$x$, 'n=1');
  perform pg_temp.q('R893', 'Spieler: ändert den Text', p1, 'authenticated', $x$update public.wiki_pages set body = 'UAT Spieler' where title = 'UAT Stand'$x$, 'rows=1');
  perform pg_temp.q('R894', 'Seite ist danach unbestätigt', st, 'authenticated', $x$select count(*) from public.wiki_pages where title = 'UAT Stand' and not kanonisch$x$, 'n=1');
  perform pg_temp.q('R895', 'Spieler: legt keinen Knoten als Spielercharakter an', p1, 'authenticated', $x$insert into public.player_map_nodes(label, is_pc) values ('UAT PC neu', true)$x$, 'err:42501');
  perform pg_temp.q('R896', 'Spieler: legt weiter normale Knoten an', p1, 'authenticated', $x$insert into public.player_map_nodes(label) values ('UAT normal neu')$x$, 'rows=1');
  perform pg_temp.q('R897', 'ST: legt einen Spielercharakter-Knoten an', st, 'authenticated', $x$insert into public.player_map_nodes(label, is_pc) values ('UAT PC neu', true)$x$, 'rows=1');
  perform pg_temp.q('R898', 'Browserfehler: Zeitpunkt kommt von der Datenbank', p2, 'authenticated', $x$insert into public.client_errors(kind, message, created_at) values ('error', 'UAT Zeit', now() - interval '3 days')$x$, 'rows=1');
  perform pg_temp.q('R899', 'Browserfehler: gespeichert mit der jetzigen Zeit', st, 'authenticated', $x$select count(*) from public.client_errors where message = 'UAT Zeit' and created_at > now() - interval '1 minute'$x$, 'n=1');
  perform pg_temp.q('R900', 'Push: unbekannter Dienst wird abgelehnt', p1, 'authenticated', $x$select count(*) from (select public.push_subscribe('https://push.example/ep4-aaaaaaaaaaaaaaaa', 'P256dhP256dhP256dhP256dh', 'AuthAuthAuth', 'UAT')) s$x$, 'err:22023');
  perform pg_temp.q('R901', 'Push: bekannter Dienst nur als echter Rechnername', p1, 'authenticated', $x$select count(*) from (select public.push_subscribe('https://fcm.googleapis.com@push.example/ep5-aaaaaaaa', 'P256dhP256dhP256dhP256dh', 'AuthAuthAuth', 'UAT')) s$x$, 'err:22023');
  perform pg_temp.q('R902', 'Push: Chrome, Edge und Safari gehen', p1, 'authenticated', $x$select count(*) from (values ('https://fcm.googleapis.com/fcm/send/aaaaaaaaaaaa'), ('https://wns2-par02p.notify.windows.com/w/?token=aaaa'), ('https://web.push.apple.com/aaaaaaaaaaaa')) u(e), lateral (select public.push_subscribe(u.e, 'P256dhP256dhP256dhP256dh', 'AuthAuthAuth', 'UAT')) s$x$, 'n=3');

  select format('UAT total=%s pass=%s fail=%s | %s', count(*), count(*) filter (where pass), count(*) filter (where not pass),
    string_agg(tid || '=' || got || case when pass then '' else '!FAIL(erwartet ' || expect || ')' end, '; ' order by (regexp_replace(tid, '\D', '', 'g'))::int))
  into rep from pg_temp.res;
  raise exception '%', rep;
end $uat$;
