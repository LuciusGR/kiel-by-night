// Kiel by Night · Dokumente (Supabase Storage, privater Bucket "documents")
// Alle laden hoch, Spieler löschen nur eigene Dateien. ST-Entwürfe sind für Spieler unsichtbar (RLS + Storage-Policy).
import { h, toast, errMsg, guard, head, fmtDate, confirmBtn, ask } from "../lib.js";
import { sb, S, go, registerView, authorName } from "../core.js";
import { parseTags, docMatches } from "../doc_filter.js";

const BUCKET = "documents";
const MAX = 20 * 1024 * 1024;
const TYPES = { pdf: "application/pdf", md: "text/markdown", txt: "text/plain", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };
const safeName = n => n.normalize("NFKD").replace(/[^\w.\-]+/g, "_").replace(/_+/g, "_").slice(-80) || "datei";

registerView("docs", async m => {
  let docs = [], editing = null, flt = { folder: "", tags: [] }, links = [], pLabels = new Map(), wTitles = new Map();
  m.append(head("Dokumente", "Handouts, Karten, Bilder und Recherchen. Alle laden hoch, gelöscht wird nur, was man selbst hochgeladen hat."));

  const f = h("input", { type: "file", id: "up-file", accept: Object.values(TYPES).join(",") });
  const t = h("input", { type: "text", id: "up-title", placeholder: "Titel" }), d = h("input", { type: "text", id: "up-desc", placeholder: "Kurzbeschreibung (optional)" });
  const fo = h("input", { type: "text", id: "up-folder", placeholder: "z. B. Handouts", list: "doc-folders", maxlength: 60 }), tg = h("input", { type: "text", id: "up-tags", placeholder: "Tags, mit Komma getrennt" });
  const folderList = h("datalist", { id: "doc-folders" });
  const asDraft = S.isST ? h("input", { type: "checkbox", id: "up-draft" }) : null;
  const btn = h("button", { class: "btn primary", type: "button", onclick: upload }, "Hochladen");
  // Bild vor dem Hochladen drehen (seit 1.32.0): Vorschau mit "Drehen", gedreht wird beim Hochladen im Browser (Canvas).
  // Nur JPEG, PNG und WEBP; GIF bliebe sonst ohne Animation. Handyfotos liegen oft quer.
  const ROTATABLE = ["image/jpeg", "image/png", "image/webp"];
  let rot = 0, previewUrl = null;
  const prevImg = h("img", { alt: "Vorschau", class: "up-preview", "data-up-preview": "1" });
  const rotBtn = h("button", { class: "btn small", type: "button", "data-rotate": "1", onclick: () => { rot = (rot + 90) % 360; prevImg.style.transform = "rotate(" + rot + "deg)"; rotBtn.textContent = rot ? "Drehen ↻ (" + rot + "°)" : "Drehen ↻"; } }, "Drehen ↻");
  const prevBox = h("div", { class: "row", hidden: true, style: "align-items:center" }, h("div", { class: "up-preview-wrap" }, prevImg), rotBtn);
  f.addEventListener("change", () => {
    const file = f.files && f.files[0]; rot = 0; prevImg.style.transform = ""; rotBtn.textContent = "Drehen ↻";
    if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
    if (!file || !ROTATABLE.includes(file.type)) { prevBox.hidden = true; return; }
    previewUrl = URL.createObjectURL(file); prevImg.src = previewUrl; prevBox.hidden = false;
  });
  async function rotated(file) {
    if (!rot || !ROTATABLE.includes(file.type)) return file;
    const bmp = await createImageBitmap(file), side = rot === 90 || rot === 270;
    const cv = document.createElement("canvas"); cv.width = side ? bmp.height : bmp.width; cv.height = side ? bmp.width : bmp.height;
    const cx = cv.getContext("2d"); cx.translate(cv.width / 2, cv.height / 2); cx.rotate(rot * Math.PI / 180); cx.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
    const blob = await new Promise(res => cv.toBlob(res, file.type, 0.92));
    return blob ? new File([blob], file.name, { type: file.type }) : file;
  }
  m.append(h("div", { class: "panel stack", style: "margin-bottom:20px" },
    h("div", { class: "row" }, h("div", { class: "field" }, h("label", { for: "up-file" }, "Datei (PDF, Bild, Text · max. 20 MB)"), f), h("div", { class: "field" }, h("label", { for: "up-title" }, "Titel"), t), h("div", { class: "field" }, h("label", { for: "up-desc" }, "Beschreibung"), d)),
    h("div", { class: "row" }, h("div", { class: "field" }, h("label", { for: "up-folder" }, "Ordner (optional)"), fo, folderList), h("div", { class: "field" }, h("label", { for: "up-tags" }, "Tags (optional)"), tg)),
    prevBox,
    h("div", { class: "row", style: "align-items:center" }, btn, asDraft ? h("label", { for: "up-draft", style: "display:inline-flex;gap:6px;align-items:center" }, asDraft, "Als ST-Entwurf (für Spieler unsichtbar)") : null)));
  const filterBox = h("div", { class: "stack docfilter", "data-doc-filter": "1", style: "margin-bottom:14px" });
  const grid = h("div", { class: "docs" }), draftBox = h("div", {});
  m.append(filterBox, grid, draftBox);

  async function upload() {
    let file = f.files && f.files[0];
    if (!file) { toast("Bitte eine Datei wählen.", true); return; }
    if (file.size > MAX) { toast("Datei ist zu groß (max. 20 MB).", true); return; }
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    const type = file.type || TYPES[ext] || "";
    if (!Object.values(TYPES).includes(type)) { toast("Dateityp wird nicht unterstützt (PDF, Bild, Text).", true); return; }
    btn.disabled = true; btn.textContent = "Lädt hoch …";
    file = await rotated(file).catch(() => file);
    const path = `${S.user.id}/${crypto.randomUUID()}-${safeName(file.name)}`;
    try {
      const up = await sb.storage.from(BUCKET).upload(path, file, { contentType: type, upsert: false });
      if (up.error) throw up.error;
      const ins = await sb.from("documents").insert({ title: t.value.trim() || file.name, description: d.value.trim(), storage_path: path, file_name: file.name, content_type: type, size_bytes: file.size, draft: !!(asDraft && asDraft.checked), folder: fo.value.trim().slice(0, 60), tags: parseTags(tg.value) });
      if (ins.error) { await sb.storage.from(BUCKET).remove([path]); throw ins.error; }
      toast("Hochgeladen."); f.value = ""; t.value = ""; d.value = ""; fo.value = ""; tg.value = ""; prevBox.hidden = true; rot = 0;
      await load(); draw();
    } catch (e) { toast(errMsg(e), true); }
    btn.disabled = false; btn.textContent = "Hochladen";
  }

  async function load() {
    const { data, error } = await sb.from("documents").select("*").order("created_at", { ascending: false });
    if (error) { toast(errMsg(error), true); return; }
    docs = data;
    // Verknüpfungen mit Knoten der Karten (Spielerkarte für alle, Storytellerkarte nur ST); fehlen sie noch, bleibt die Liste leer
    const [lk, pn, wp] = await Promise.all([sb.from("document_links").select("*"), sb.from("player_map_nodes").select("id, label"), sb.from("wiki_pages").select("id, title")]);
    links = lk.error ? [] : lk.data.filter(l => l.scope !== "st" || S.isST);
    pLabels = new Map((pn.error ? [] : pn.data).map(x => [x.id, x.label]));
    wTitles = new Map((wp.error ? [] : wp.data).map(x => [x.id, x.title]));
    // Vorschaubilder: signierte URLs (1 h), nur für Bilder
    const imgs = docs.filter(x => x.content_type.startsWith("image/") || x.content_type === "application/pdf").map(x => x.storage_path);
    if (imgs.length) {
      const { data: urls } = await sb.storage.from(BUCKET).createSignedUrls(imgs, 3600);
      const map = new Map((urls || []).map(u => [u.path, u.signedUrl]));
      for (const x of docs) x._thumb = map.get(x.storage_path) || null;
    }
  }

  async function open(x) {
    const w = window.open("about:blank", "_blank"); // vor dem await öffnen, sonst blockt der Popup-Blocker
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(x.storage_path, 3600);
    if (error || !data) { if (w) w.close(); toast(errMsg(error || {}), true); return; }
    if (w) { w.opener = null; w.location.href = data.signedUrl; } else location.href = data.signedUrl;
  }

  // Titel und Beschreibung nachträglich ändern (Uploader und ST; die Datei selbst bleibt unverändert)
  function editForm(x) {
    const t = h("input", { type: "text", id: "doc-title", value: x.title }), d = h("textarea", { id: "doc-desc", style: "min-height:70px" }, x.description || ""), fo = h("input", { type: "text", id: "doc-folder", value: x.folder || "", list: "doc-folders", maxlength: 60 }), tg = h("input", { type: "text", id: "doc-tags", value: (x.tags || []).join(", ") });
    return h("div", { class: "doc" }, h("div", { class: "meta stack" },
      h("div", { class: "field" }, h("label", { for: "doc-title" }, "Titel"), t),
      h("div", { class: "field" }, h("label", { for: "doc-desc" }, "Beschreibung"), d),
      h("div", { class: "field" }, h("label", { for: "doc-folder" }, "Ordner"), fo),
      h("div", { class: "field" }, h("label", { for: "doc-tags" }, "Tags (mit Komma getrennt)"), tg),
      h("div", { class: "actions" },
        h("button", { class: "btn small primary", type: "button", onclick: async () => {
          const title = t.value.trim(); if (!title) { toast("Bitte einen Titel eintragen.", true); return; }
          await guard(sb.from("documents").update({ title, description: d.value.trim(), folder: fo.value.trim().slice(0, 60), tags: parseTags(tg.value) }).eq("id", x.id), "Gespeichert.");
          editing = null; await load(); draw();
        } }, "Speichern"),
        h("button", { class: "btn small", type: "button", onclick: () => { editing = null; draw(); } }, "Abbrechen"))));
  }

  // Karten-Elemente, mit denen das Dokument verknüpft ist: Klick springt zum Knoten
  function linkChips(x) {
    const mine = links.filter(l => l.document_id === x.id);
    if (!mine.length) return null;
    return h("div", { class: "chips", "data-doc-links": "1" }, ...mine.map(l => {
      const st = l.scope === "st", wk = l.scope === "wiki", name = (st ? l.label : wk ? wTitles.get(l.node_key) : pLabels.get(l.node_key)) || l.label || "Knoten";
      return h("span", { class: "chip", style: "cursor:default" },
        h("button", { class: "linkbtn", type: "button", title: st ? "Auf der Storytellerkarte zeigen" : wk ? "Wiki-Seite öffnen" : "Auf der Spielerkarte zeigen", onclick: () => st ? go("st", { tab: "map", focus: l.node_key }) : wk ? go("wiki", { page: l.node_key }) : go("map", { focus: l.node_key }) }, (st ? "ST: " : wk ? "Wiki: " : "") + name),
        h("button", { class: "linkbtn", type: "button", style: "margin-left:6px", "aria-label": "Verknüpfung lösen: " + name, onclick: async () => { if (!(await ask("Verknüpfung lösen?", "Das Dokument bleibt erhalten, ist aber nicht mehr hier verknüpft.", "Ja, lösen"))) return; await guard(sb.from("document_links").delete().eq("id", l.id), "Verknüpfung gelöst."); await load(); draw(); } }, "×"));
    }));
  }

  // Ordner und Tags am Dokument: Klick setzt den Filter
  function tagChips(x) {
    if (!x.folder && !(x.tags || []).length) return null;
    return h("div", { class: "chips", "data-doc-tags": "1" },
      x.folder ? h("button", { class: "chip linkbtn", type: "button", "data-folder": x.folder, title: "Nur diesen Ordner zeigen", onclick: () => { flt.folder = x.folder; draw(); } }, "📁 " + x.folder) : null,
      ...(x.tags || []).map(t => h("button", { class: "chip linkbtn", type: "button", "data-tag": t, title: "Nach diesem Tag filtern", onclick: () => { if (!flt.tags.includes(t)) flt.tags.push(t); draw(); } }, "#" + t)));
  }

  // Filterleiste: Ordner (Alle, je Ordner, ohne Ordner) und Tags (mehrere gelten zusammen)
  function drawFilter() {
    const vis = S.isST ? docs : docs.filter(x => !x.draft);
    const folders = [...new Set(vis.map(x => x.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de"));
    const tags = [...new Map(vis.flatMap(x => x.tags || []).map(t => [t.toLowerCase(), t])).values()].sort((a, b) => a.localeCompare(b, "de"));
    folderList.replaceChildren(...folders.map(f => h("option", { value: f })));
    if (flt.folder && flt.folder !== "\u0000" && !folders.includes(flt.folder)) flt.folder = "";
    flt.tags = flt.tags.filter(t => tags.some(y => y.toLowerCase() === t.toLowerCase()));
    if (!folders.length && !tags.length) { filterBox.replaceChildren(); return; }
    const chip = (label, on, fn, attr) => h("button", { class: "chip linkbtn" + (on ? " active" : ""), type: "button", "aria-pressed": on ? "true" : "false", ...attr, onclick: fn }, label);
    const count = f => vis.filter(x => docMatches(x, { folder: f, tags: flt.tags })).length;
    const rows = [];
    if (folders.length) rows.push(h("div", { class: "chips", role: "group", "aria-label": "Ordner" },
      chip("Alle (" + count("") + ")", !flt.folder, () => { flt.folder = ""; draw(); }, { "data-f": "all" }),
      ...folders.map(f => chip("📁 " + f + " (" + count(f) + ")", flt.folder === f, () => { flt.folder = f; draw(); }, { "data-f": f })),
      vis.some(x => !x.folder) ? chip("Ohne Ordner (" + count("\u0000") + ")", flt.folder === "\u0000", () => { flt.folder = "\u0000"; draw(); }, { "data-f": "none" }) : null));
    if (tags.length) rows.push(h("div", { class: "chips", role: "group", "aria-label": "Tags" },
      ...tags.map(t => { const on = flt.tags.some(y => y.toLowerCase() === t.toLowerCase()); return chip("#" + t, on, () => { flt.tags = on ? flt.tags.filter(y => y.toLowerCase() !== t.toLowerCase()) : [...flt.tags, t]; draw(); }, { "data-t": t }); }),
      flt.tags.length || flt.folder ? h("button", { class: "btn small", type: "button", "data-filter-reset": "1", onclick: () => { flt = { folder: "", tags: [] }; draw(); } }, "Filter zurücksetzen") : null));
    filterBox.replaceChildren(...rows);
  }

  // PDF-Vorschau (seit 1.58.0): erste Seite per pdf.js (lokal unter vendor/pdfjs) auf eine Leinwand; schlägt das fehl, bleibt die Marke „PDF“.
  let pdfLib = null;
  async function pdfJs() {
    if (!pdfLib) { pdfLib = import("../../vendor/pdfjs/pdf.min.mjs"); }
    const lib = await pdfLib; lib.GlobalWorkerOptions.workerSrc = new URL("../../vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href; return lib;
  }
  async function pdfPreview(box, url) {
    try {
      const lib = await pdfJs();
      const pdf = await lib.getDocument({ url }).promise, page = await pdf.getPage(1);
      const base = page.getViewport({ scale: 1 }), scale = Math.min(2, 480 / base.width), vp = page.getViewport({ scale });
      const cv = h("canvas", { class: "pdf-preview", "data-pdf-preview": "1", "aria-label": "Vorschau der ersten Seite" });
      cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
      await page.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise;
      box.replaceChildren(cv); box.classList.add("has-pdf");
      pdf.destroy();
    } catch (e) { /* Marke bleibt */ }
  }
  const pdfObserver = typeof IntersectionObserver === "function" ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { pdfObserver.unobserve(e.target); pdfPreview(e.target, e.target.dataset.pdfUrl); } }), { rootMargin: "200px" }) : null;

  function card(x) {
    const img = x.content_type.startsWith("image/"), pdf = x.content_type === "application/pdf" && x._thumb, ext = (x.file_name.split(".").pop() || "Datei").toUpperCase();
    const mineOrSt = S.isST || x.uploader_id === S.user.id;
    if (editing === x.id) return editForm(x);
    return h("div", { class: "doc", "data-doc": x.id },
      (() => {
        const t = h("div", { class: "thumb" }, img && x._thumb ? h("img", { src: x._thumb, alt: x.title, loading: "lazy" }) : h("span", { class: "ext" }, ext));
        if (pdf) { t.dataset.pdfUrl = x._thumb; if (pdfObserver) pdfObserver.observe(t); else pdfPreview(t, x._thumb); }
        return t;
      })(),
      h("div", { class: "meta" }, h("strong", {}, x.title), x.description ? h("span", { class: "muted", style: "font-size:.9rem" }, x.description) : null,
        h("span", { class: "muted", style: "font-size:.82rem" }, fmtDate(x.created_at) + " · " + authorName(x.uploader_id) + (x.size_bytes ? " · " + Math.max(1, Math.round(x.size_bytes / 1024)) + " KB" : "")),
        tagChips(x),
        linkChips(x),
        h("div", { class: "actions" },
          h("button", { class: "btn small", type: "button", onclick: () => open(x) }, "Öffnen"),
          mineOrSt && (S.isST || !x.draft) ? h("button", { class: "btn small", type: "button", onclick: () => { editing = x.id; draw(); } }, "Bearbeiten") : null,
          x.draft && S.isST ? h("button", { class: "btn small primary", type: "button", onclick: async () => { await guard(sb.from("documents").update({ draft: false }).eq("id", x.id), "Für Spieler freigegeben."); await load(); draw(); } }, "Freigeben") : null,
          mineOrSt ? confirmBtn("Löschen", async () => {
            await guard(sb.from("documents").delete().eq("id", x.id), "Gelöscht.");
            const r = await sb.storage.from(BUCKET).remove([x.storage_path]);
            if (r.error) toast("Datei blieb im Speicher: " + errMsg(r.error), true);
            await load(); draw();
          }) : null)));
  }

  function draw() {
    drawFilter();
    const filtered = !!(flt.folder || flt.tags.length), ok = x => docMatches(x, flt);
    const pub = docs.filter(x => !x.draft && ok(x)), drafts = docs.filter(x => x.draft && ok(x));
    grid.replaceChildren(...(pub.length ? pub.map(card) : [h("div", { class: "empty" }, filtered ? "Keine Dokumente mit diesem Filter." : "Noch keine Dokumente.")]));
    if (S.isST) draftBox.replaceChildren(h("h3", { style: "margin:28px 0 12px" }, "ST-Entwürfe ", h("span", { class: "badge st" }, "versteckt")),
      drafts.length ? h("div", { class: "docs" }, ...drafts.map(card)) : h("div", { class: "empty" }, "Keine Entwürfe. Beim Hochladen „Als ST-Entwurf“ anhaken."));
  }

  await load();
  draw();
  // Sprung von der Karte: Dokument anzeigen und hervorheben
  const f2 = S.arg && S.arg.focus; const el = f2 && m.querySelector('[data-doc="' + f2 + '"]');
  if (el) { if (el.scrollIntoView) el.scrollIntoView({ block: "start" }); el.style.outline = "2px solid var(--sea)"; }
});
