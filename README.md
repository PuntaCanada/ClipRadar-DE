# ClipRadar DE

Unabhängiges deutsches Twitch-Clip-Portal. Keine Video-Downloads, keine Social-Media-Uploads, keine Tracking-Skripte, keine erfundenen produktiven Inhalte.

## Lokal

Node 22+: `npm test`, `npm run check`, `npm run preview`. Vorschau ohne Live-Daten. Keine Abhängigkeiten für Tests und Vorschau.

## Datenquelle und Grenzen

Offizielle Twitch Helix API: [Get Clips](https://dev.twitch.tv/docs/api/reference/clips), [Get Streams](https://dev.twitch.tv/docs/api/reference/streams), [Einbettung](https://dev.twitch.tv/docs/embed/video-and-clips/). App-Zugangsdaten serverseitig. Automatische Entdeckung über deutschsprachige Live-Streams (bis zu zwei Seiten mit jeweils 100 pro Aktualisierung; bis zu 300 bekannte Kanal-IDs, einschließlich zuletzt entdeckter Offline-Kanäle), alternativ verifizierte Kanal-IDs. Pro Stunde rotieren bis zu vier Kanäle, 12 Ergebnisse je Abfrage, vier Zeitfenster. Zusätzlich exakte ID-Revalidierung von aller bis zu 240 bisherigen Clips in Gruppen zu 100. Maximal 240 sichtbare Clips; keine vollständige Twitch-Rangliste, keine Garantie der Abdeckung offline befindlicher Kanäle. Alle Zeiträume gleitend; Aufrufe sind kumuliert. Allzeit-Auswahl enthält nur beobachtete Clips. Titelheuristik ist keine Inhaltsmoderation. Kein automatischer Abruf der eigentlichen Medien. Keine öffentliche Rohdaten-API. Metadaten werden spätestens 24 Stunden nach der letzten erfolgreichen Einzelprüfung ausgeblendet und KV-Snapshots laufen ab. Bei Fehler keine Ersetzung durch leere Erfolgsdaten; partielle Abfragen werden markiert. Fehlende Clips nicht automatisch als gelöscht klassifizieren. Dauerhaftes Blockieren über `BLOCKED_CLIPS` und `BLOCKED_CHANNELS`. Favoriten lokal, direkte Links über originale Twitch-ID; ein nicht erfasster Clip erhält einen Hinweis statt auf einen falschen Clip zu führen.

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

Aktualisierung: maximal 30 Twitch-Anfragen pro Cron, regulär höchstens 22 (OAuth, zwei Streams-Seiten, 16 Ranglistenabfragen und drei ID-Batches). Maximal 48 KV-Schreibvorgänge täglich, zwei KV-Lesezugriffe pro HTML-Seitenaufruf. CPU-Budget von 10 ms je Free-Cron und kontoweite Limits müssen real gemessen werden.
