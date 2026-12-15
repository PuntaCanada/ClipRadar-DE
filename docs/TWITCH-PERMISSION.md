# Twitch-Nutzungsfreigabe – Anfrage und Entwurf

Status (10.12.2026): Betreiber bestätigt Versand über das offizielle Twitch-Kontaktformular; Antwort und Ticketnummer noch nicht nachgewiesen. Der folgende Text ist der ursprüngliche Entwurf, nicht die wortgetreue Kopie des abgeschickten Formulars. Keine Geheimnisse, Nutzerdaten oder Clip-Beispiele übermitteln. Schriftliche Antwort von Twitch bzw. erforderliche Rechteinhaber-Freigaben dokumentieren; keine bloße Forumsmeinung als Freigabe werten.

Offizielle Kontaktwege: https://dev.twitch.tv/support/ und https://help.twitch.tv/s/contactsupport

Subject: Clarification of API and embed permissions for ClipRadar DE

Hello Twitch Developer Support,

I am developing ClipRadar DE, a free, independent website intended to help viewers discover entertaining German-language Twitch clips and visit the original channels.

The project uses the documented Helix Get Streams and Get Clips endpoints and the official Twitch clip player. It does not download, rehost, edit or redistribute video files. It would link to original Twitch clips, display selected titles, broadcaster names, creation dates, view counts and official thumbnail URLs, and provide editorial and calculated rankings. No raw-data API or media proxy would be exposed.

Could you please clarify whether the following uses are permitted under the current Developer Services Agreement, or require specific prior written permission?

1. A password-protected, operator-only pilot that polls one or two explicitly approved channels hourly and temporarily caches the selected clip metadata for up to 24 hours.
2. A public, free discovery website using the official player, selected metadata and linked thumbnails without video copies, including rankings based on views and estimated views per hour.
3. Refreshing or retaining channel IDs and revalidating still-available clips across successive refreshes, including removal requests and revoked content; what retention and deletion limits apply?
4. Whether later advertisements or sponsorships would require separate authorization.
5. Any additional developer, broadcaster or rights-holder approvals, display requirements or data handling conditions we should meet.

The website remains password-protected, and scheduled data collection and public access are currently disabled. Please let me know the appropriate process to obtain any required permission.

Thank you.
ClipRadar DE

## Versandprotokoll

10.12.2026 – Versand durch Betreiber bestätigt. Vorbereiteter Formularbetreff: API and Embed Permissions – ClipRadar DE. Kategorie General / Terms of Service, Guidelines, and DMCA / Different question about terms or guidelines. Inhalt: automatisierte stündliche Metadatenabrufe, bis zu 24 Stunden Cache, Titel/Kanalnamen/Aufrufzahlen/Original-Thumbnails, Tages-/Wochen-/Monatsrankings, öffentliches kostenloses Portal mit offiziellen Embeds, mögliche spätere Werbung/Sponsoring und weitere Rechteinhaber-Genehmigungen. Bitte um Weiterleitung an zuständiges Developer- oder Rechtsteam. Kein Wortlaut der tatsächlich abgeschickten Eingabe unabhängig verifiziert. Keine Ticketnummer vorliegend. Schriftliche Klärung bleibt ausstehend; Sammlung und Veröffentlichung bleiben deaktiviert. Keine private Korrespondenz oder persönlichen Daten im öffentlichen Repository ablegen.

## Aktualisierung 15.12.2026 – Antwort des Twitch-Staff

Der Betreiber hat eine Antwort aus dem offiziellen Entwicklerforum vorgelegt: Twitch stellt auf Anfrage keine individuelle schriftliche Genehmigung oder gesonderten kommerziellen Vereinbarungen aus und beurteilt nicht die konkrete rechtliche Zulässigkeit des Projekts. Das ist weder eine Freigabe noch eine projektspezifische Ablehnung. Keine erneute Anfrage allein zur Erlangung derselben allgemeinen Auskunft. Der Kontaktformularvorgang ist davon getrennt; eine Ticketantwort ist nicht nachgewiesen. Keine personenbezogenen Daten oder private Korrespondenz im Repository.

Geprüfte offizielle Quellen (15.12.2026): https://legal.twitch.com/en/legal/developer-agreement/ (insbesondere Abschnitt VI, VII, Schedule 1 C/D; indexierte Vertragsstellen, direkte Seite nur eingeschränkt auslesbar), https://dev.twitch.tv/docs/api/reference/clips und https://dev.twitch.tv/docs/embed/video-and-clips/ sowie https://dev.twitch.tv/docs/embed/. Die 24-Stunden-Cache-Ausnahme ist an Bedingungen geknüpft; insbesondere ist sie keine pauschale Erlaubnis zur Weitergabe von API-Daten. Offizielle Embeds sind dokumentiert, stellen aber keine allgemeine Lizenz an Drittinhalten dar. Rechteprüfung, Datenverarbeitung und öffentliche Aggregation bleiben eigenständige Freigabepunkte. Keine Monetarisierung.
