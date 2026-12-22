// Übergang auf den Build (1.89.0): Wer noch die alte index.html im Zwischenspeicher hat, sucht hier das alte Skript.
// Einmal neu laden holt die neue Seite. Kein Teil der Anwendung.
try { if (!sessionStorage.getItem("kbn-build")) { sessionStorage.setItem("kbn-build", "1"); location.reload(); } } catch (_) { location.reload(); }
