# Twitch und Cloudflare – Vorbereitung (10.12.2026)

Status: Quellcode und Cron-Konfiguration vorhanden; noch kein Cloudflare-Deployment oder Live-API-Test. Kein Wechsel in einen kostenpflichtigen Tarif.

## Einmalige Einrichtung

1. Im bestehenden Twitch-Konto unter https://dev.twitch.tv/console/apps eine Entwickleranwendung registrieren. Die App-ID und das App-Secret erlauben den Client-Credentials-Flow. Kein neuer Social-Media-Account erforderlich. Falls das Formular eine Redirect-URL verlangt, die später tatsächliche HTTPS-Domain bzw. für lokale Entwicklung eine zulässige localhost-URL eintragen. Keine fremden Domains verwenden.
2. Im bestehenden Cloudflare-Konto Workers Free und die verfügbaren kontoweiten Kontingente überprüfen. Einen KV-Namespace für ClipRadar erstellen, dessen ID in wrangler.toml als CLIPS-Binding eintragen. Die Namespace-ID ist kein Secret; Tokens und Secrets nie committen.
3. Vor einem öffentlichen Deployment Betreiberkontakt, Impressum und vollständige Datenschutzerklärung ergänzen und Twitch-Entwicklerbedingungen/Einbettungsregeln prüfen. Vorschau ist standardmäßig gesperrt (SITE_PUBLIC=false, RELEASE_APPROVED=false); zusätzliche Versions-Preview-URLs sind deaktiviert. DATA_USE_APPROVED=false und INGEST_ENABLED=false verhindern Datenabrufe. Siehe verbindliche [Freigabecheckliste](RELEASE-GATES.md). PREVIEW_PASSWORD als Secret mit mindestens 24 Zeichen setzen; Nutzername preview, nur HTTPS. Ohne Secret bleibt der Zugang gesperrt. Alle statischen Assets durchlaufen den Worker. Vorschau liefert noindex und robots.txt Disallow. Nach vollständiger Daten-, Rechts-, Betriebs- und Betreiberfreigabe SITE_ORIGIN als tatsächlichen HTTPS-Origin ohne abschließenden Slash setzen und RELEASE_APPROVED sowie SITE_PUBLIC ausdrücklich aktivieren; der Worker verlangt weitere Konfigurationsprüfungen (siehe Freigabecheckliste). Erst dann sind Sitemap und kanonische URL verfügbar. Andere Hosts bleiben geschützt.
4. Mit Node 22+ im Projekt npm test und npm run check ausführen. Für den kostenlosen Cloudflare-Worker Wrangler 4 verwenden (lokal, kein GitHub-Runner); zunächst Dry-Run, danach ausschließlich eine geschützte Vorschau gemäß Abschnitt A der Freigabecheckliste deployen. Keine automatische Tarifumstellung zulassen.
5. Cloudflare-Secrets TWITCH_CLIENT_ID und TWITCH_CLIENT_SECRET im Dashboard bzw. per wrangler secret put interaktiv hinterlegen, nie in Git oder Chat. CONTACT_EMAIL und optional TWITCH_CHANNEL_IDS als Variablen konfigurieren. Die bestehende Cron-Konfiguration lautet 17 * * * * (UTC); sie führt keine Datenabrufe durch, solange DATA_USE_APPROVED und INGEST_ENABLED nicht beide true sind.
6. Ersten echten Abruf beobachten, Quellstatus, Clip-IDs, deutsche Sprachfilterung, Direktlinks, Einbettung auf der realen Domain und Löschmechanismen prüfen. Desktop und Mobilbrowser prüfen; unter 400 px Playerbreite führt der Klick direkt zu Twitch. Cron mindestens zweimal erfolgreich ausführen lassen und CPU-/KV-Verbrauch messen. Keine Testdaten veröffentlichen.

## Ressourcen und Grenzen

Offizielle Dokumentation:
- Twitch App-Token: https://dev.twitch.tv/docs/api/get-started/
- Clips (maximal 100 IDs pro Revalidierungsabfrage): https://dev.twitch.tv/docs/api/reference/clips
- Streams: https://dev.twitch.tv/docs/api/reference/streams
- Workers-Limits: https://developers.cloudflare.com/workers/platform/limits/
- KV-Preise und Freikontingente: https://developers.cloudflare.com/kv/platform/pricing/
- Wrangler-Konfiguration: https://developers.cloudflare.com/workers/wrangler/configuration/

Die aktuelle Implementierung plant maximal 24 Cron-Aufrufe pro Tag, je maximal 24 Twitch-HTTP-Aufrufe (hartes Code-Limit), regulär höchstens 22, und bei erfolgreicher Aktualisierung zwei KV-Schreibvorgänge (bis zu 48 pro Tag). Zwei KV-Lesevorgänge pro dynamischem Seitenaufruf. Kontoweite Nutzung anderer Websites mitberücksichtigen. Workers Free hat laut Dokumentation 10 ms CPU-Zeit je Cron-Ausführung; Netzwerkwartezeit zählt nicht. Tatsächlicher CPU-Verbrauch ist noch unbekannt. Bei Überschreitung Stichprobe oder Verarbeitung verkleinern, niemals automatisch upgraden. Die Website sammelt eine begrenzte Stichprobe, keine vollständigen Twitch-Charts; Allzeit bedeutet aktuelle erfasste Auswahl, kein dauerhaftes Archiv. Bei Ausfall bleiben nur noch gültige Daten sichtbar.

## Freigabestatus

- Import: 15/15 Tests bestanden. Aktueller Ausbau: 22/22 lokale Node-Regressionstests und Syntaxprüfungen bestanden; Chromium offline bei 1280 × 900 und 375 × 812 mit Testdaten, gemockten Bildanfragen, Suche, Favoriten im Speicher und Zufallsauswahl bestanden; beide Screenshots visuell geprüft. Lokale HTTP-Navigation wurde durch die Umgebung blockiert. Echter Player, dauerhafte Favoritenspeicherung, Cloudflare-Routing und Live-Browser-Abnahme bleiben offen.
- Zentralen Website-Standard gelesen; lokaler Verweis in AGENTS.md. CI-Durchsetzung nicht eingerichtet, da keine zusätzlichen Runner.
- Echter Twitch-Abruf, Worker-Cron und CPU-Verbrauch, Live-Browser-Abnahme, vollständige Rechts- und SEO-Prüfung: offen.
- Kein Deployment erfolgt, keine laufenden Kosten ausgelöst.

## Änderungen am Abruf

Bis zu zwei Seiten mit je 100 deutschsprachig gekennzeichneten Live-Kanälen pro Stundenlauf; nur erneut entdeckte IDs werden in den neuen Snapshot übernommen. Alternativ explizit konfigurierte Kanal-IDs. Unabhängige Cursor rotieren sechs Kanäle pro Stunde (24 Stunden/7 Tage) und zwei Kanäle (30 Tage/Allzeit) innerhalb des aktuell verfügbaren Pools. Wechselnde Live-Kanäle begrenzen die Abdeckung; keine vollständige tägliche Erfassung. Bis zu 240 bisherige, noch nicht abgelaufene Clip-IDs werden in Gruppen von bis zu 100 revalidiert. Fehlgeschlagene ID-Prüfungen werden als Fehler gemeldet; unbestätigte Clips werden nicht in einen neuen Snapshot übernommen. Bei erfolgreicher ID-Abfrage ohne die betreffende ID verschwindet sie aus der Auswahl. Bei vollständigem Abruffehler bleibt der bisherige Snapshot nur bis zur ursprünglichen KV-Ablauffrist bestehen. Keine Verlängerung der Cache-Lebensdauer durch Kopieren alter API-Daten. Maximal 24 Twitch-Anfragen pro Lauf. Vorschaubilder stammen aus dem Helix-Feld thumbnail_url, werden nur von validierten HTTPS-Twitch-Bildhosts und erst nach Klick direkt geladen; keine Kopie oder Proxy-Speicherung der Bilder. Auf Mobilgeräten mit weniger als 400 px Playerbreite bleibt der Original-Link erhalten.

## Ausbau: Rotation, Quoten und PWA

- 30/30 lokale Node-Tests bestanden, Syntaxprüfung inklusive render.mjs. Chromium offline bei 1280 × 900 und 375 × 812: beide Screenshots visuell geprüft, Kategorien, Rangplätze, Suche, Favoriten mit simuliertem Local Storage und Zufallsauswahl getestet. HTTPS-Navigation war durch die Umgebung blockiert; echte Browser-Persistenz, Installation, Live-Player und HTTP-/Cloudflare-Abnahme offen.
- 429 (OAuth und Helix) stoppt weitere Netzwerkaufrufe und speichert eine Sperrfrist aus Ratelimit-Reset bzw. Retry-After (mindestens eine Stunde). KV-basierter Stundenslot überspringt Wiederholungen bestmöglich, ist jedoch kein atomarer Lock. Bei 24 regulären Cron-Aufrufen sind maximal 576 Twitch-Anfragen und 48 KV-Schreibvorgänge am Tag geplant. Die übliche Obergrenze bleibt 22 Anfragen je Cron. Kontoweite Kontingente und tatsächliche 10-ms-CPU-Grenze müssen gemessen werden. Keine kostenpflichtigen Tarife aktivieren.
- Auswahl über alle Rankings statt ausschließlich Trending; Kategorien sind Titelheuristiken. Nicht verfügbare Favoriten bleiben lokal gespeichert.
- Öffentliches Web-App-Manifest und SVG-Icon vorbereitet; kein Service Worker und kein Offline-Cache, keine bestätigte Installierbarkeit. Geschützte Vorschau bleibt gesperrt.
- Offizielle Limits: https://developers.cloudflare.com/workers/platform/limits/ und https://dev.twitch.tv/docs/api/guide/ (429). Rechtliche Freigabe und Liveprüfung bleiben offen.

## Inbetriebnahme-Stand

- 35/35 Node-Regressionstests und erweiterte Syntaxprüfung bestanden. Lokaler Node-HTTP-Server: acht Routen mit Status 200 und noindex geprüft. Chromium-HTTP-Navigation wurde durch die Umgebung blockiert; Offline-Rendering von Startseite und Legal-Seiten auf 1280 × 900 und 375 × 812 geprüft, zwei Impressum-Screenshots visuell kontrolliert. Keine Live-Browser- oder Cloudflare-Abnahme.
- Authentifizierte Diagnose `/_status` gibt ausschließlich Konfigurationsprüfungen und begrenzte Quellenstatusdaten aus. Legal-Seiten `/impressum` und `/datenschutz` sind geschützt, bis die technischen Freigabebedingungen erfüllt sind; es wurden keine Betreiberangaben erfunden.
- Keine vorhandenen nutzbaren Cloudflare-/Twitch-Zugänge in der aktuellen Ausführungsumgebung gefunden. Wrangler nicht installiert; Dry-Run und Cloudflare-Deployment nicht durchgeführt. Keine neuen Runner, kein automatisierter Deploy, keine Tarifänderung. Maßgeblich für alle nächsten Schritte: [Freigabecheckliste](RELEASE-GATES.md).

**Twitch-Antwort vom 15.12.2026:** Keine individuelle Genehmigung oder rechtliche Projektbewertung durch Twitch. Die Antwort ist in `TWITCH-PERMISSION.md` dokumentiert. Sie ersetzt nicht die Prüfung der Entwicklerbedingungen, Drittinhaltsrechte, Datenverarbeitung und Betreiberfreigabe. Die automatische Sammlung und öffentliche Freigabe bleiben standardmäßig deaktiviert. Der private Pilot erfordert eine ausdrücklich geprüfte Datenfreigabe für ein bis zwei konfigurierte Kanäle. Keine Monetarisierung.
