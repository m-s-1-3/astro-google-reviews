# Audit report branch-feat-grapi-source - 2026-12-15

Generated: 2026-12-15T08:35:20Z
Gate: pass
Scope: branch - Range: 2129aa2ed187..26fb94758c95
Target: 26fb94758c957e256c5d82c746d4170bc0abda83
Baseline: none
## Dismissed high/secret findings

Dismissed or downgraded by the security-auditor. Each row blocks the gate until the user accepts it in docs/audit/accepted.md.

| ID | Source | Scanner severity | Reason |
|---|---|---|---|
| (none) | | | |

## Security findings

| ID | Severity | Status | Delta | File | Finding | Recommendation |
|---|---|---|---|---|---|---|
| (none) | | | | | | |

## Dismissed scanner findings

| ID | Reason |
|---|---|
| npm-audit-b6cf6db1b8 | css-what 7.0.0 steht nur als Peer-Unterabhaengigkeit von astro (ueber css-select/svgo, `peer: true`) im lokalen Entwicklungs-Lockfile; kein Code dieses Pakets parst oder serialisiert CSS-Selektoren, und Verbraucher-Seiten loesen astro samt Abhaengigkeiten ueber ihr eigenes Lockfile auf (astro ist nur peerDependency `>=4`). Die Version ist seit der Basis unveraendert und kommt von registry.npmjs.org. |
| npm-audit-99afd8eda1 | css-what 7.0.0 steht nur als Peer-Unterabhaengigkeit von astro (ueber css-select/svgo, `peer: true`) im lokalen Entwicklungs-Lockfile; kein Code dieses Pakets parst CSS-Selektoren, und der Befund ist ein Stapelueberlauf (Denial of Service) ohne Angreifer-Eingabe in diesem Repo. Verbraucher-Seiten loesen astro ueber ihr eigenes Lockfile auf. |
| npm-audit-de1d4e8a42 | css-what 7.0.0 steht nur als Peer-Unterabhaengigkeit von astro (ueber css-select/svgo, `peer: true`) im lokalen Entwicklungs-Lockfile; kein Code dieses Pakets serialisiert Selektor-ASTs, und der Befund ist ein Stapelueberlauf (Denial of Service) ohne Angreifer-Eingabe in diesem Repo. Verbraucher-Seiten loesen astro ueber ihr eigenes Lockfile auf. |
| osv-scanner-f371120e40 | Gleiche Advisory wie npm-audit-99afd8eda1: css-what 7.0.0 nur als Peer-Unterabhaengigkeit von astro im lokalen Entwicklungs-Lockfile, kein Selektor-Parsing im Paket, reiner Stapelueberlauf (Denial of Service). |
| osv-scanner-bea877bbbc | Gleiche Advisory wie npm-audit-b6cf6db1b8: css-what 7.0.0 nur als Peer-Unterabhaengigkeit von astro im lokalen Entwicklungs-Lockfile; kein Code dieses Pakets baut Selektoren aus fremden Eingaben. |
| osv-scanner-90d9a089a8 | Gleiche Advisory wie npm-audit-de1d4e8a42: css-what 7.0.0 nur als Peer-Unterabhaengigkeit von astro im lokalen Entwicklungs-Lockfile, keine Selektor-Serialisierung im Paket, reiner Stapelueberlauf (Denial of Service). |

## Lead review

Recommendations, never blocking.

Run: 26fb94758c95-70103e15

### Summary

Der Branch ergänzt `fetchServiceReviews` (grapi als zweite Quelle) sauber. Die zwei neuen Commits schließen die größte Lücke der Vorrunde: `safeHttpUrl` lässt in der Komponente nur absolute http(s)-URLs in `href`/`src`, mit gutem Negativtest. Das Lockfile-Update betrifft nur die Entwicklungsumgebung. Offen bleiben die Ortszuordnung über den Index im Mehr-Orte-Pfad, die doppelte Request-Logik und die Tatsache, dass die URL-Prüfung nur im Renderer greift, nicht in den Daten, die `fetch` an die Seiten gibt. Zuerst: die Orte im Mehr-Orte-Pfad über `id` statt über die Antwortreihenfolge zuordnen.

### Recommendations

| ID | Category | Priority | File | Recommendation |
|---|---|---|---|---|
| review-4c6f1d3015 | implementation | should | src/fetch.ts:229 | Mehr-Orte-Pfad: `places.map((p, i) => … p.id ?? ids[i] …)` übernimmt Reihenfolge und Anzahl der Service-Antwort. Laut README und JSDoc kommt das Ergebnis aber „in the order asked“. Fehlt ein Ort in der Antwort, kommt er in anderer Reihenfolge oder ohne `id`, dann landen Name, Bewertung und Reviews beim falschen Ort oder verschwinden still, weil `r.placeId === id` nichts mehr trifft. Besser über `ids.map(id => places.find(p => p.id === id))` gehen und bei einem fehlenden Ort einen `GoogleReviewsError` werfen oder ihn bewusst leer liefern. Dazu ein Test mit vertauschter Reihenfolge und einem fehlenden Ort. |
| review-22d75774c9 | security-smell | should | src/fetch.ts:233 | `safeHttpUrl` wirkt nur in `Reviews.astro`. `fetchServiceReviews` gibt `url`, `writeUrl` (Z. 233–234), `authorUrl` und `url` je Review (Z. 219, 225) ungeprüft zurück. `writeUrl` und `authorUrl` rendert die Komponente gar nicht, die README (Z. 131) bietet sie den Seiten aber für eigenes Markup an. Dort landet ein `javascript:`-Wert aus grapi wieder in einem `href`. Außerdem fällt ein ungültiges `p.url` nicht auf den Google-Maps-Rückfall zurück (`p.url \|\| …` greift nur bei leerem Wert), die Komponente zeigt dann gar keinen Link. Vorschlag: `safeHttpUrl` schon beim Mapping in `fetch.ts` anwenden (`url: safeHttpUrl(p.url) ?? <Rückfall>`, `authorUrl: safeHttpUrl(r.authorUrl)` usw.) und die Prüfung in der Komponente als zweite Schicht behalten. Ob das ein Befund ist, entscheidet der Security-Auditor. |
| review-a91029bbd6 | duplication | should | src/fetch.ts:234 | `fetchPlaceReviews` (Z. 82–98, 110–111) und `fetchServiceReviews` (Z. 196–209, 233–234) enthalten dieselbe Logik zweimal: Request mit `AbortSignal.timeout` und Fehler „not reachable“, Body lesen, `slice(0, 300)` + JSON-Fehlertext + `GoogleReviewsError` mit Status, dazu die Rückfall-URLs `https://www.google.com/maps/place/?q=place_id:` und `https://search.google.com/local/writereview?placeid=`. Ein Helfer `requestJson(address, headers, timeoutMs, label, scrubToken?)` und zwei Funktionen `mapsUrl(id)`/`writeReviewUrl(id)` würden das bündeln. Dann wird ein Fix (z. B. Scrubbing, Body-Fehler) nicht nur an einer Stelle gemacht. |
| review-1b498c3708 | maintainability | should | src/types.ts:37 | Die Dokumentation der gemeinsamen Typen beschreibt nur noch die Google-Quelle und ist für grapi falsch: `reviews` „At most five: that is all the Places API returns“ (Z. 37), `authorPhoto` „Served by Google“ (Z. 11), `relativeTime` „written by Google“ (Z. 18). Die README ist angepasst, die Typen nicht. Wer `PlaceReviews` nutzt, liest dort die falsche Obergrenze. Die Kommentare quellenneutral formulieren. |
| review-3bb35af63b | security-smell | should | src/fetch.ts:221 | Teilweise erledigt durch dc6dc05: `javascript:`/`data:` kommen nicht mehr in `src`/`href` der Komponente. Offen bleibt: `new URL(r.avatar, \`${origin}/\`)` nimmt auch absolute URLs auf fremde Hosts an, und `safeHttpUrl` lässt jeden http(s)-Host durch. Liefert grapi eine `https://lh3.googleusercontent.com/…`-URL, wird sie trotz der Regel „sites must neither hot-link …“ eingebunden; `http://` ergäbe zudem Mixed Content. Vorschlag: Avatar nur übernehmen, wenn `new URL(...).origin === origin`. Ob das ein Befund ist, entscheidet der Security-Auditor. |
| review-6ff1351817 | duplication | could | src/Reviews.astro:59 | `safeHttpUrl(review.authorPhoto)` (Z. 59 und 60) und `safeHttpUrl(review.url)` (Z. 72, zweimal) werden je Karte doppelt berechnet, Prüfung und genutzter Wert können beim Ändern auseinanderlaufen. Für den Ort ist es mit `placeUrl` schon richtig gelöst. Gleich machen: am Anfang des `map`-Callbacks `const photo = photos ? safeHttpUrl(review.authorPhoto) : undefined; const more = safeHttpUrl(review.url);` und nur diese Werte verwenden. |
| review-844d8d486e | maintainability | could | src/Reviews.astro:49 | Das neue Verhalten der Komponente (Zähler als `<span>` statt `<a>`, Initiale statt Bild, kein „mehr“-Link bei unsicherer URL) ist ungetestet; getestet ist nur `safeHttpUrl` selbst. Wird die Prüfung beim nächsten Umbau an einer der drei Stellen vergessen, merkt es kein Test. Wenn das Mapping wie in review-22d75774c9 nach `fetch.ts` wandert, genügt dort ein Test in `test/service.test.ts` mit `javascript:`-Werten für `url`, `writeUrl`, `authorUrl` und `avatar`. |
| review-e0752b27c0 | implementation | could | src/fetch.ts:205 | `await response.text().catch(() => '')` schluckt auch im Erfolgsfall Fehler beim Lesen des Bodys (z. B. Abbruch durch das Timeout-Signal mitten im Body, Verbindungsabbruch). Die Folge ist die irreführende Meldung „answer is not valid JSON“ statt „timeout“. Im `ok`-Pfad den Lesefehler als „Reviews service not reachable: …“ (gescrubbt) melden und nur im Fehlerpfad auf `''` zurückfallen. |
| review-37fd0f1f45 | naming | could | src/fetch.ts:212 | `GoogleReviewsError` wird jetzt auch für grapi-Fehler geworfen („Reviews service answered 401“). Der Name passt nicht mehr zur Quelle. Ein Umbenennen würde die öffentliche API brechen. Daher besser ein neutraler Alias (`export { GoogleReviewsError as ReviewsError }`) oder eine Unterklasse `ReviewsServiceError extends GoogleReviewsError`, damit Seiten beide Quellen unterscheiden können, ohne dass bestehende `instanceof`-Prüfungen brechen. |
| review-1d38ff1a1e | security-smell | could | src/fetch.ts:191 | `baseUrl` wird ohne Prüfung übernommen. Ein versehentliches `http://…` in `REVIEWS_API_URL` schickt den Site-Token im Klartext als `Authorization`-Header. Eine kurze Prüfung `new URL(baseUrl).protocol === 'https:'` (Ausnahme `localhost` für Tests) schließt das aus. Dabei kann auch ein Pfadanteil in `baseUrl` abgewiesen werden, denn laut JSDoc ist eine reine Origin gemeint. |
| review-0f77d3fb8f | security-smell | could | package-lock.json | Nach `npm audit fix` (26fb947) bleibt `css-what` 7.0.0 mit drei mittleren Advisories (GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff), eingezogen über `svgo` → `css-select` aus der Astro-Entwicklungsabhängigkeit. Das Paket liefert das Lockfile nicht aus (`files`: `src`, `README.md`), betroffen ist nur die lokale Entwicklung. Im Commit-Text oder MR kurz festhalten, dass diese Restbefunde bewusst offen bleiben, bis `svgo`/`css-select` eine Version mit `css-what >= 8.1.0` ziehen, damit spätere Audits sie nicht neu bewerten müssen. |

## Scanners

| Tool | Status | Findings | Note |
|---|---|---|---|
| gitleaks | ran | 0 |  |
| semgrep | ran | 0 |  |
| phpstan | skipped | 0 | not applicable: no phpstan.neon(.dist) |
| composer-audit | skipped | 0 | not applicable: no composer.lock |
| npm-audit | ran | 3 | lockfiles: package-lock.json; against https://registry.npmjs.org/, repository .npmrc ignored |
| osv-scanner | ran | 3 | lockfiles: package-lock.json; not covered: vendored C/C++ code, untracked files |
| dart-analyze | skipped | 0 | not applicable: no pubspec.yaml |
| mcp-pinning | ran | 0 |  |
