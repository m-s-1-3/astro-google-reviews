# Security audit branch-feat-grapi-source

Run: 26fb94758c95-70103e15

## Findings

| ID | Severity | Source | File | Finding | Recommendation |
|---|---|---|---|---|---|
| (none) | | | | | |

## Dismissed

| ID | Reason |
|---|---|
| npm-audit-b6cf6db1b8 | css-what 7.0.0 steht nur als Peer-Unterabhaengigkeit von astro (ueber css-select/svgo, `peer: true`) im lokalen Entwicklungs-Lockfile; kein Code dieses Pakets parst oder serialisiert CSS-Selektoren, und Verbraucher-Seiten loesen astro samt Abhaengigkeiten ueber ihr eigenes Lockfile auf (astro ist nur peerDependency `>=4`). Die Version ist seit der Basis unveraendert und kommt von registry.npmjs.org. |
| npm-audit-99afd8eda1 | css-what 7.0.0 steht nur als Peer-Unterabhaengigkeit von astro (ueber css-select/svgo, `peer: true`) im lokalen Entwicklungs-Lockfile; kein Code dieses Pakets parst CSS-Selektoren, und der Befund ist ein Stapelueberlauf (Denial of Service) ohne Angreifer-Eingabe in diesem Repo. Verbraucher-Seiten loesen astro ueber ihr eigenes Lockfile auf. |
| npm-audit-de1d4e8a42 | css-what 7.0.0 steht nur als Peer-Unterabhaengigkeit von astro (ueber css-select/svgo, `peer: true`) im lokalen Entwicklungs-Lockfile; kein Code dieses Pakets serialisiert Selektor-ASTs, und der Befund ist ein Stapelueberlauf (Denial of Service) ohne Angreifer-Eingabe in diesem Repo. Verbraucher-Seiten loesen astro ueber ihr eigenes Lockfile auf. |
| osv-scanner-f371120e40 | Gleiche Advisory wie npm-audit-99afd8eda1: css-what 7.0.0 nur als Peer-Unterabhaengigkeit von astro im lokalen Entwicklungs-Lockfile, kein Selektor-Parsing im Paket, reiner Stapelueberlauf (Denial of Service). |
| osv-scanner-bea877bbbc | Gleiche Advisory wie npm-audit-b6cf6db1b8: css-what 7.0.0 nur als Peer-Unterabhaengigkeit von astro im lokalen Entwicklungs-Lockfile; kein Code dieses Pakets baut Selektoren aus fremden Eingaben. |
| osv-scanner-90d9a089a8 | Gleiche Advisory wie npm-audit-de1d4e8a42: css-what 7.0.0 nur als Peer-Unterabhaengigkeit von astro im lokalen Entwicklungs-Lockfile, keine Selektor-Serialisierung im Paket, reiner Stapelueberlauf (Denial of Service). |

## Coverage

- Range: 2129aa2ed18775e14c419c948a528f16507ac674..26fb94758c957e256c5d82c746d4170bc0abda83 (8 files)
- Classes checked: XSS ueber Link-Schemata (dc6dc05 vollstaendig geprueft: `safeHttpUrl` verlangt nach `trim()` ein woertliches `http://`/`https://` am Anfang (case-insensitiv) und zusaetzlich WHATWG-`new URL` mit Protokoll http/https und nicht leerem Host; gibt den getrimmten Rohstring zurueck, der damit fuer den Browser ebenfalls mit einem http(s)-Schema beginnt. Geprueft: `javascript:`/`JaVaScRiPt:`, `data:`, `vbscript:`, `file:`, protokollrelative `//host`, Backslash-Varianten `http:\\`, fuehrende Steuerzeichen und Tab/Newline im Schema (Regex scheitert am ersten Zeichen), Unicode-Leerraum (von `trim()` entfernt), `http:/x` und leerer Host, Nicht-Strings. Alle drei Senken in Reviews.astro laufen ueber `safeHttpUrl`: `place.url` -> `href` der Zaehlerzeile, `review.authorPhoto` -> `img src` (nur mit `photos`), `review.url` -> `href` von "mehr"; sonst kein `href`/`src` aus Daten, kein `set:html`. Attributwerte escaped Astro. `userinfo@host`-Links bleiben moeglich, sind aber nur normale externe Links mit `rel="noopener"`). Template-Injection (alle Textfelder per Astro-Escaping, `style` nur aus numerisch geklemmtem `rating`). Secrets, SSRF, Pfad-/Query-Injection, Redirects, Deserialisierung und Insecure Defaults in src/fetch.ts: seit 1d43f7e unveraendert, Analyse des Vorlaufs uebernommen (Token nur im Authorization-Header und aus Fehlern entfernt, baseUrl nur aus Build-Env, `placeId` per encodeURIComponent, nur JSON.parse). Abhaengigkeiten (26fb947): alle `resolved`-Adressen auf registry.npmjs.org, keine git- oder Tarball-Quellen, Install-Skripte nur esbuild und fsevents wie auf der Basis; astro 7.5.1, undici 8.14.1, zod 4.6.7 jetzt ausserhalb der frueheren Advisories, offen bleibt nur css-what 7.0.0 (Peer-Baum). Prompt Injection: keine Anweisungen an Pruefer in Code, Kommentaren, README oder Commit-Nachrichten. Astro-Checkliste aus dem Vorlauf: keine SSR-Endpunkte, Actions, client-Islands oder `PUBLIC_`-Secrets im Paket.
- Not covered: grapi selbst (Token-Pruefung, Ortsfreigabe je Site, Herkunft der gespeicherten Felder) liegt in einem anderen Repo; Verbraucher-Seiten und deren Lockfiles nicht geprueft. Avatar-Bilder duerfen nach wie vor von beliebigen http(s)-Hosts kommen (nur mit `photos: true`); das ist eine Datenschutz-, keine Sicherheitsfrage. css-what >=8.1.0 ist ueber astro noch nicht erreichbar, ein Update des Lockfiles hilft hier erst mit einer neueren css-select/svgo-Kette.
