# Security audit branch-feat-reviews-slider

Run: 5be32993f88d-1e112194

## Findings

| ID | Severity | Source | File | Finding | Recommendation |
|---|---|---|---|---|---|
| (none) | | | | | |

## Dismissed

| ID | Reason |
|---|---|
| semgrep-c0f693b13a | `NOSCRIPT_FULL_TEXT` ist eine feste String-Konstante in `src/Reviews.astro:55` ohne jeden Daten- oder Eingabeanteil. |
| semgrep-5850f3220b | `prevIcon` ist entweder der von Astro gerenderte Slot `prev` der einbindenden Seite (Entwickler-Markup, Ausdrücke darin escaped Astro selbst) oder ein festes SVG mit konstantem Pfad; Bewertungsdaten fließen nicht hinein. |
| semgrep-7391b8f1fd | `nextIcon` stammt wie `prevIcon` nur aus dem Slot `next` der Seite oder einem festen SVG mit konstantem Pfad; keine Bewertungs- oder Anfragedaten. |
| semgrep-a33dfbc2c6 | `closeIcon` stammt nur aus dem Slot `close` der Seite oder einem festen SVG mit konstantem Pfad; das `aria-label` ist ein normal escaptes Attribut. |
| semgrep-9869ebdebe | Gleicher Wert `prevIcon` wie semgrep-5850f3220b (Slot der Seite oder Konstante), nur ein zweites Mal in der großen Ansicht ausgegeben. |
| semgrep-aa10d8ec01 | Gleicher Wert `nextIcon` wie semgrep-7391b8f1fd (Slot der Seite oder Konstante), nur ein zweites Mal in der großen Ansicht ausgegeben. |
| npm-audit-b6cf6db1b8 | css-what 7.0.0 kommt nur transitiv über die Peer-Abhängigkeit astro -> svgo -> css-select, läuft nur zur Build-Zeit auf den eigenen SVGs bzw. Selektoren der Seite ohne Angreifer-Eingabe, und der Lockfile-Eintrag ist gegenüber der Basis unverändert. |
| npm-audit-99afd8eda1 | Stack-Überlauf durch tief verschachtelte Selektoren ist ein reiner DoS der Build-Zeit-Abhängigkeit css-what (astro -> svgo) ohne Angreifer-Eingabe; DoS ist ausgeschlossen. |
| npm-audit-de1d4e8a42 | Stack-Erschöpfung beim Serialisieren ist ein reiner DoS der Build-Zeit-Abhängigkeit css-what (astro -> svgo) ohne Angreifer-Eingabe; DoS ist ausgeschlossen. |
| osv-scanner-f371120e40 | Dieselbe Advisory wie npm-audit-99afd8eda1 (GHSA-2xp8-p559-r942): reiner DoS in css-what zur Build-Zeit ohne Angreifer-Eingabe. |
| osv-scanner-bea877bbbc | Dieselbe Advisory wie npm-audit-b6cf6db1b8 (GHSA-4x64-245j-54h4): css-what verarbeitet nur Selektoren aus eigenen Build-Assets über svgo, kein Angreifer-Selektor erreicht den Parser. |
| osv-scanner-90d9a089a8 | Dieselbe Advisory wie npm-audit-de1d4e8a42 (GHSA-9j36-46c5-8qff): reiner DoS in css-what zur Build-Zeit ohne Angreifer-Eingabe. |

## Coverage

- Range: aa527d991ee71734b663168cc519ca31c4a6a4bc..5be32993f88de4da16b1ee7e0a7ac458f171d58d (16 files)
- Classes checked: XSS/Template-Injection (`set:html`, Astro-Escaping von `review.text`, `author`, `relativeTime`, `publishedAt` im `datetime`-Attribut, `style`-Werte nur aus Zahlen), URL-Injection (`href`/`src` nur über `safeHttpUrl`, `target="_blank"` mit `rel="noopener"`), DOM-Sinks im Client-Skript `src/slider.ts` (kein `innerHTML`/`insertAdjacentHTML`/`eval`, nur `textContent` und numerische `dataset`-Werte), Secrets (gitleaks 0, kein Schlüssel im Diff), Datenschutz-Drittanfragen (Autorfotos weiterhin nur mit `photos`, große Ansicht zeigt nur Initialen), Abhängigkeiten (package.json/Lockfile nur Versionsnummer geändert; css-what-Advisories bewertet), Prompt-Injection in README, Kommentaren und Test-Fixtures, Astro-Checkliste.
- Not covered: SSR-Endpunkte, Middleware, Actions, CSP/Hosting-Header und Env-Variablen existieren in diesem Paket nicht (reine Komponentenbibliothek); Inhalte der Slots `prev`/`next`/`close` liegen bei der einbindenden Seite und werden dort geprüft.
