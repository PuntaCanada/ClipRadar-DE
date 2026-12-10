# Freigabecheckliste – ClipRadar DE

Stand: 10.12.2026. Nur dieses Projekt. Kein neuer Runner, kein kostenpflichtiger Tarif, keine automatische Freigabe. Die folgenden Punkte werden erst mit echter Evidenz abgehakt. GitHub-Commits sind keine Cloudflare-Deployments.

## A. Geschützte Vorschau (noch nicht deployed)

- [ ] Bestehenden Cloudflare-Account und Workers-Free-Tarif sowie kontoweite verbleibende Worker- und KV-Kontingente im Dashboard verifizieren. Keine kostenpflichtigen Ressourcen oder Upgrades erstellen.
- [ ] Dedizierten KV-Namespace für ClipRadar erstellen oder einen bestehenden eindeutig diesem Projekt zugeordneten Namespace prüfen. Keine Ressourcen anderer Projekte ändern. Die Namespace-ID lokal in `wrangler.toml` einsetzen.
- [ ] Bestehende Twitch-Entwickler-App speziell für ClipRadar prüfen oder im vorhandenen Twitch-Konto registrieren (2FA erforderlich). Keine Client-ID einer anderen App ohne zulässige eindeutige Zuordnung übernehmen. Secrets nur in Cloudflare oder lokaler geschützter Konfiguration, nie in Git oder Chat.
- [ ] `npm test` und `npm run check`, anschließend `wrangler deploy --dry-run` mit installierter Wrangler-4-Version. Keine Workers Builds/GitHub-Actions aktivieren. Vor Deployment `SITE_PUBLIC=false`, `RELEASE_APPROVED=false`, `DATA_USE_APPROVED=false`, `INGEST_ENABLED=false`, `preview_urls=false` und `assets.run_worker_first=true` bestätigen.
- [ ] Geschützte Worker-Vorschau auf `workers.dev` deployen; `PREVIEW_PASSWORD` (mindestens 24 Zeichen, zufällig und nur dem Betreiber bekannt) als Secret setzen. Ohne korrektes Passwort bleiben Homepage, CSS, JS, Manifest, Impressum und Datenschutz gesperrt. `robots.txt` ist absichtlich ohne Login abrufbar und sperrt Indexierung. `/_status` bleibt auch später ausschließlich mit Vorschau-Login erreichbar.
- [ ] Anonymen HTTP-Status 401 und noindex prüfen, auch bei Assets und alternativen Hosts. Authentifizierte HTTPS-Vorschau, Legal-Seiten und `/_status` prüfen. Keine Secrets aus der Diagnose herausgeben.

## B. Datenfreigabe und Live-Test (noch offen)

- [ ] Aktuelle Twitch Developer Services Agreement und Embed-Regeln auf Zulässigkeit der konkreten Clip-Aggregation, Metadatenanzeige, Sortierung, Bildverlinkung, Aufbewahrung (einschließlich kanalbezogener IDs und revalidierter Metadaten), Entfernung und Nutzung der API prüfen. Ungeklärte Weiterverbreitungs-/Cache-Regeln nicht durch technische Maßnahmen als automatisch gelöst betrachten. Falls nötig ausdrücklich Twitch um Erlaubnis bitten; ohne Klärung keine Live-Datensammlung starten.
- [ ] Cloudflare-Verarbeitung, rechtliche Grundlage und Lösch-/Meldeprozess auch für Streamer-Metadaten dokumentieren. Keine Videos herunterladen, keine Medienkopien speichern, keine öffentliche Rohdaten-API.
- [ ] App-ID und App-Secret als `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET` hinterlegen. Erst nach obiger Prüfung `DATA_USE_APPROVED=true` und `INGEST_ENABLED=true` setzen. `SITE_PUBLIC=false` und `RELEASE_APPROVED=false` unverändert lassen.
- [ ] Mindestens zwei echte Cron-Läufe prüfen. Erste Stichprobe bevorzugt mit kleiner, verifizierter Kanalliste (`TWITCH_CHANNEL_IDS`); dann erst Pool erweitern. `/_status` muss Konfiguration, erreichbares KV, frischen Quellenstatus und tatsächlichen Clip-Bestand zeigen. Keine Testdaten auf den Worker bringen.
- [ ] Cloudflare CPU (10 ms Free-Cron), externe Requests, KV-Reads/Writes und Account-Kontingente messen. Bei Überschreitung oder instabilen Quellen Abruf deaktivieren und Last reduzieren, kein Tarifupgrade. KV-Stundenslot ist bestmöglicher Schutz, kein atomarer Lock.
- [ ] Tatsächliche deutsche Clips, Titel, stabile Original-IDs, Direktlinks, Einbettung auf der realen Domain, Löschungen, Twitch-Bilder erst nach Klick, Mobil-/Desktop-Browser und echte Local-Storage-Favoriten prüfen. Keine automatische Produktivfreigabe bei Fehlern.

## C. Rechtliche und öffentliche Freigabe (noch offen)

- [ ] Betreiber entscheidet, welche bestätigten Angaben öffentlich erscheinen. Vollständiges Impressum (insbesondere Prüfung § 5 DDG und ggf. weitere einschlägige Anforderungen), E-Mail-Kontakt und vollständige Datenschutzerklärung (u. a. Verantwortlicher, Zwecke, Rechtsgrundlagen, Empfänger/Hosting/Twitch, Drittlandtransfer, Speicherfristen, Rechte und ggf. Einwilligung nach § 25 TDDDG) prüfen. Nicht aus anderen Repositories ungeprüft übernehmen. Keine privaten Daten in öffentliches Git schreiben.
- [ ] Geprüfte Klartexte `IMPRINT_TEXT` und `PRIVACY_TEXT` als Worker-Variablen konfigurieren; `CONTACT_EMAIL` muss tatsächlich erreichbar sein. Die Worker-Prüfung validiert ausschließlich Mindestlänge, Format und Freigabe-Flags, nicht Inhalt oder Rechtskonformität.
- [ ] Prüfen, ob ein Klick zum Laden externer Medien im konkreten Setup die Anforderungen an eine informierte Einwilligung erfüllt; ggf. Consent-Oberfläche ergänzen. Moderation von rechtswidrigen, jugendgefährdenden und persönlichkeitsrechtsverletzenden Clips, Meldeweg und zeitnahe Sperrungen sicherstellen. Titelheuristik ersetzt keine Moderation.
- [ ] SEO, kanonische HTTPS-URL, Sitemap, robots.txt, Links, Bedienung und Barrierefreiheit auf realer Domain kontrollieren. PWA-Manifest vorbereitet; Installation nicht bestätigt. Kein Offline-Cache.
- [ ] Betreiberfreigabe dokumentieren, erst danach `SITE_ORIGIN` (HTTPS-Origin ohne abschließenden Slash), `RELEASE_APPROVED=true` und `SITE_PUBLIC=true` auf dem freigegebenen Deployment setzen. Die technische Sperre verlangt außerdem `DATA_USE_APPROVED`, `INGEST_ENABLED`, Kontakt, Rechtstexte, KV, Twitch-Credentials und Vorschaupasswort. Sie ist kein Ersatz für diese Checkliste. Live-Auslieferung separat verifizieren. Bei Bedarf `SITE_PUBLIC=false` und bei Datenproblemen zusätzlich `INGEST_ENABLED=false`.

## Offizielle Referenzen (geprüft bzw. zur Prüfung vorgesehen)

- https://dev.twitch.tv/docs/authentication/register-app/ (Registrierung, 2FA)
- https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/ (Client Credentials)
- https://www.twitch.tv/p/en/legal/developer-agreement/ (Nutzungsbedingungen; vollständige aktuelle Fassung nicht im Rechercheabruf sichtbar, verbindliche Klärung ausstehend)
- https://dev.twitch.tv/docs/embed/video-and-clips/ (Originalplayer)
- https://developers.cloudflare.com/workers/platform/limits/ (Free-CPU und Ressourcen)
- https://developers.cloudflare.com/kv/platform/pricing/ (Free-KV)
- https://developers.cloudflare.com/workers/configuration/secrets/ (Secrets)
- https://developers.cloudflare.com/workers/static-assets/routing/worker-script/ (Worker zuerst, auch bei statischen Assets)
- https://www.gesetze-im-internet.de/ddg/__5.html und https://www.gesetze-im-internet.de/ttdsg/__25.html (Prüfpunkte, keine Rechtsfreigabe)

## Geschützter OAuth-Verbindungstest

`/_oauth-test` ist nur über HTTPS mit dem Vorschau-Login erreichbar, solange `SITE_PUBLIC` und `INGEST_ENABLED` nicht aktiviert sind. GET und HEAD lösen keinen Twitch-Aufruf aus. Ein expliziter gleich-origin POST fordert einmalig ein App-Token über den offiziellen Client-Credentials-Endpunkt an. Token und Zugangsdaten werden weder gespeichert noch ausgegeben; keine Clip-Abfragen und keine Freigabeänderung. Ein separater KV-Zeitstempel mit 15 Minuten TTL begrenzt Wiederholungen bestmöglich (KV ist nicht atomar). Bei nicht erreichbarem KV wird der Test nicht ausgeführt. Nur feste, bereinigte Ergebnisnachrichten; maximal eine externe Anfrage pro Test. Der Test bestätigt ausschließlich OAuth, nicht die Zulässigkeit oder Funktionsfähigkeit der späteren Clip-Sammlung. Lokale Regression und Syntaxprüfung erfolgreich; echter Twitch-Test und Live-Routenprüfung erst nach Cloudflare-Deployment.
