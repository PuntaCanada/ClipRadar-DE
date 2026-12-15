# ClipRadar DE

Unabhängiges deutsches Twitch-Clip-Portal. Keine Video-Downloads, keine Social-Media-Uploads, keine Tracking-Skripte, keine erfundenen produktiven Inhalte.

## Lokal

Node 22+: `npm test`, `npm run check`, `npm run preview`. Vorschau ohne Live-Daten. Keine Abhängigkeiten für Tests und Vorschau.

## Datenquelle und Grenzen

Offizielle Twitch Helix API: [Get Clips](https://dev.twitch.tv/docs/api/reference/clips), [Get Streams](https://dev.twitch.tv/docs/api/reference/streams), [Einbettung](https://dev.twitch.tv/docs/embed/video-and-clips/). App-Zugangsdaten serverseitig. Automatische Entdeckung über deutschsprachige Live-Streams (bis zu zwei Seiten mit jeweils 100 pro Stundenlauf; nur im aktuellen Lauf bestätigte Kanal-IDs), alternativ explizit konfigurierte Kanal-IDs. Pro Stunde rotieren bis zu sechs Kanäle für 24 Stunden und sieben Tage sowie zwei für 30 Tage und Allzeit, mit jeweils 12 Ergebnissen. Beide Rotationen haben unabhängige gespeicherte Cursor. Zusätzlich exakte ID-Revalidierung aller bis zu 240 bisherigen Clips in Gruppen zu 100. Die Cursor rotieren nur innerhalb des jeweils verfügbaren Pools; wechselnde Live-Kanäle begrenzen die Abdeckung. Keine tägliche Vollerfassung. Maximal 240 sichtbare Clips; keine vollständige Twitch-Rangliste, keine Garantie der Abdeckung offline befindlicher Kanäle. Alle Zeiträume gleitend; Aufrufe sind kumuliert. Allzeit-Auswahl enthält nur beobachtete Clips. Titelheuristik ist keine Inhaltsmoderation. Kein automatischer Abruf der eigentlichen Medien. Keine öffentliche Rohdaten-API. Metadaten werden spätestens 24 Stunden nach der letzten erfolgreichen Einzelprüfung ausgeblendet und KV-Snapshots laufen ab. Bei vollständigem Abruffehler bleibt der bisherige Snapshot nur bis zu seiner ursprünglichen KV-Ablauffrist bestehen. Bei partiellen Abfragen werden nur im aktuellen Lauf bestätigte Clips gespeichert; nicht bestätigte IDs und nicht erneut entdeckte Kanal-IDs werden nicht in neue Snapshots übernommen. Fehler werden markiert. Fehlende Clips nicht automatisch als gelöscht klassifizieren. Dauerhaftes Blockieren über `BLOCKED_CLIPS` und `BLOCKED_CHANNELS`. Favoriten nur im Arbeitsspeicher der geöffneten Seite, direkte Links über originale Twitch-ID; ein nicht erfasster Clip erhält einen Hinweis statt auf einen falschen Clip zu führen.

## Deployment (noch nicht ausgeführt)

Cloudflare Workers Free mit Static Assets und KV; KEINE GitHub-Actions-Workflows oder Runner. Vor Veröffentlichung aktuelle Twitch-Entwicklerbedingungen und Datenschutz prüfen; Betreiberkontakt und vollständiges Impressum/Datenschutzerklärung ergänzen. Twitch-App im bestehenden Konto unter https://dev.twitch.tv/console/apps registrieren. Zugangsdaten ausschließlich in Cloudflare Secrets `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, niemals in Git. Free-KV-Namespace erstellen, Platzhalter in `wrangler.toml` ersetzen. Mit Wrangler 4 auf dem Free-Plan deployen. Cron 17 Minuten nach jeder vollen Stunde, UTC. Keine Aktivierung kostenpflichtiger Tarife. CPU-Limit des kostenlosen Workers ist eng; reale Last und Cron-Ausführung vor Produktivfreigabe messen, gegebenenfalls Stichprobe verkleinern. Bei KV-Fehler, fehlenden Zugangsdaten oder abgelaufenen Metadaten keine erfundenen Clips. Für Player unter 400 px Breite wird auf Twitch verlinkt; Player und offizielle Twitch-Vorschaubilder laden erst nach ausdrücklichem Klick. Twitch-Embed verwendet die tatsächliche Domain.

## Offene Freigabepunkte

- Zentrale `WEBSITE-STANDARDS.md` gelesen; siehe `AGENTS.md`. Vollständige Konformität und öffentliche Freigabe bleiben offen.
- Impressum, Betreiberkontakt, vollständige Datenschutzerklärung und Review der aktuellen Twitch-Entwicklerbedingungen.
- Twitch-Zugangsdaten, kostenloses KV und Cloudflare-Deployment; Live-API- und Browserprüfung.
- Umfangreichere Kanalabdeckung; teilbare Streamer-Ansichten verwenden die Twitch-Kanal-ID und zeigen nur aktuelle Daten.
- Moderationsprozess für Inhalte, die trotz unauffälligem Titel ungeeignet sind.

## Geschützte Vorschau und SEO

Standardmäßig ist der Worker gesperrt: HTTPS, Basic-Auth-Nutzer `preview` und Secret `PREVIEW_PASSWORD` mit mindestens 24 Zeichen. Ohne Secret keine Freigabe; statische Assets laufen ebenfalls durch den Worker. Vorschau liefert noindex und robots.txt mit Disallow; Sitemap und kanonische HTTPS-URL erst bei ausdrücklichem `SITE_PUBLIC=true` auf der konfigurierten `SITE_ORIGIN` (ohne abschließenden Slash). Andere Hosts bleiben geschützt. Keine Veröffentlichung vor Rechts- und Live-Prüfung.

Aktualisierung: maximal 24 Twitch-Anfragen pro Cron, regulär höchstens 22 (OAuth, zwei Streams-Seiten, 16 Ranglistenabfragen und drei ID-Batches). Maximal 48 KV-Schreibvorgänge täglich bei regulärem Cron, zwei KV-Lesezugriffe pro HTML-Seitenaufruf. HTTP 429 stoppt weitere Anfragen; der nächste Cron respektiert Ratelimit-Reset bzw. Retry-After (mindestens eine Stunde Pause). Doppelte Ausführung im selben UTC-Stundenfenster wird bestmöglich über KV verhindert; KV ist kein atomarer Lock. Bei 24 Cron-Aufrufen sind höchstens 576 Twitch-Anfragen am Tag möglich. CPU-Budget von 10 ms je Free-Cron und kontoweite Limits müssen real gemessen werden.

Die begrenzte Clip-Auswahl erhält Spitzenreiter aus allen Bestenlisten. Humor-Hinweise werden nur anhand von Titeln vergeben. Favoriten werden nicht dauerhaft gespeichert. Beim Aufruf wird der frühere Local-Storage-Schlüssel entfernt. Abgelaufene Clip-Daten samt Favoriten und Player werden aus der geöffneten Hauptseite entfernt. Die öffentliche Website erhält ein Web-App-Manifest und ein eigenes SVG-Icon. Kein Service Worker, kein Offline-Cache und keine Garantie der Installierbarkeit; Vorschau bleibt geschützt.

## Inbetriebnahme-Sperren

Der erste Cloudflare-Deploy ist ausschließlich eine geschützte Vorschau: `SITE_PUBLIC`, `RELEASE_APPROVED`, `DATA_USE_APPROVED` und `INGEST_ENABLED` sind standardmäßig `false`, zusätzliche Versions-Preview-URLs sind abgeschaltet. Der Cron-Handler führt nur bei `DATA_USE_APPROVED=true` und `INGEST_ENABLED=true` Datenabrufe aus. Die passwortgeschützte JSON-Diagnose `/_status` prüft Konfiguration und zeigt den Quellenstatus, ohne Secrets oder rohe API-Daten auszugeben. Sie bleibt auch nach einer öffentlichen Freigabe geschützt. Die Freigabe verlangt zusätzlich eine gültige HTTPS-Domain, Twitch-Zugangsdaten, KV-Binding, Vorschaupasswort, Betreiberkontakt, freigegebene Impressums- und Datenschutztexte (`IMPRINT_TEXT`, `PRIVACY_TEXT`, Klartext, nicht in Git). Diese Prüfungen sind technische Mindestbedingungen, keine juristische Prüfung oder Live-Abnahme. Die Texte werden maskiert/escaped als HTML unter `/impressum` und `/datenschutz` angezeigt. Einzelheiten und Stopppunkte: [Inbetriebnahme](docs/DEPLOYMENT.md), [Freigabecheckliste](docs/RELEASE-GATES.md).
