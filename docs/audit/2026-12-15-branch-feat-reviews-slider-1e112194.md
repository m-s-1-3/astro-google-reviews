# Audit report branch-feat-reviews-slider - 2026-12-15

Generated: 2026-12-15T14:12:27Z
Gate: pass
Scope: branch - Range: aa527d991ee7..5be32993f88d
Target: 5be32993f88de4da16b1ee7e0a7ac458f171d58d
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

## Lead review

Recommendations, never blocking.

Run: 5be32993f88d-1e112194

### Summary

Der Slider ist sauber gebaut: reine Rechenfunktionen in `src/slider.ts` sind exportiert und getestet, das Grid bleibt ohne Script, ohne JS bleibt alles lesbar, und `init()` ist idempotent. Schwachstellen sind die Lebensdauer der Event-Listener bei Client-Navigation, eine 300-Zeilen-Closure `setup()` ohne Verhaltenstest und vierfach kopiertes Sterne-Markup. Zuerst: alle Listener in `setup()` an einen `AbortController` hängen und beim Seitenwechsel abbauen. Ein Projekt-`AGENTS.md`/`CLAUDE.md` gibt es im Repo nicht; geprüft wurde gegen die globalen Regeln und die Astro-Checkliste. Die `set:html`-Treffer von semgrep betreffen nur build-zeitliche Slots und Konstanten; das bewertet der Security-Auditor.

### Recommendations

| ID | Category | Priority | File | Recommendation |
|---|---|---|---|---|
| review-95c7b6335c | implementation | should | src/slider.ts:184 | `setup()` hängt `blur` (Z. 184) und `resize` (Z. 396) an `window` und startet einen `ResizeObserver` (Z. 122), baut sie aber nie ab. Mit Astros ClientRouter läuft `init()` nach jeder Navigation erneut (`SliderScript.astro:12`), die alten Slider sind dann aus dem DOM, ihre Closures (Strip, Karten, Dialog) bleiben aber über `window` erreichbar. Je besuchter Slider-Seite wachsen also Speicher und Arbeit pro `resize`/`blur`. Lösung: in `setup()` einen `AbortController` anlegen, `{ signal }` an alle `addEventListener` geben, den Observer merken und beides in einem `astro:before-swap`-Listener abbauen (`abort()`, `disconnect()`). |
| review-e727d4b910 | maintainability | should | src/slider.ts:102 | `setup()` umfasst rund 300 Zeilen in einer Closure: Strip-Pfeile, Maus-Drag, Klick-gegen-Drag-Erkennung, Dialog-Öffnen/-Schließen mit Animation, Endlos-Blättern und Swipe, verbunden über rund 15 geteilte veränderliche `let`-Variablen (`dragged`, `swiped`, `crossing`, `closing`, `id`, `drag` ...). Die Tests (`test/slider.test.ts`) decken nur die reinen Helfer ab. Gerade die heiklen Abläufe hat kein Test: Klick nach Drag unterdrückt, Schließen während `cross()`, Fokus zurück auf die Karte. Lösung: in `setupStrip(root, strip, cards)` und `setupLargeView(root, big, cards)` aufteilen und für diese Abläufe einige DOM-Tests (happy-dom oder jsdom) schreiben. |
| review-539df30525 | duplication | should | src/Reviews.astro:78 | Das Sterne-Markup (zwei `gr-stars-row`-Reihen mit je fünf SVGs plus `role="img"`/`aria-label`) steht viermal fast gleich: Z. 77-80 (Summary), 99-102 (Grid-Karte), 132-135 (Slider-Karte) und 178-181 (große Ansicht). Ebenso der Kartenkopf (Gesicht, Autor, Zeit) in Z. 90-98 und 123-131. Eine Änderung an Sternen oder A11y muss sonst an vier Stellen gleich gemacht werden. Lösung: eine interne Komponente `Stars.astro` (Props `rating`, `label`, `small`) und eine `ReviewHead.astro` herausziehen. |
| review-ddde18b300 | implementation | could | src/Reviews.astro:172 | Die große Ansicht zeigt immer den Initialen-Kreis, auch wenn `photos` an ist und die Karte im Strip das Foto zeigt (Z. 124-126). Beim Öffnen wächst das Blatt aus der Karte heraus, und das Bild springt dabei vom Foto zur Initiale. Falls das nicht so gewollt ist, dieselbe Bedingung `photo ? <img> : <initial>` wie in der Karte verwenden (am besten über die gemeinsame `ReviewHead`-Komponente). Ist es gewollt, dann mit einem Kommentar begründen. |
| review-6b6b37b5b2 | duplication | could | src/slider.ts:151 | Die Startposition einer Karte im Strip (`strip.scrollLeft + c.left - s.left - room` mit `paddingLeft` aus `getComputedStyle`) wird in `endDrag` (Z. 147-152) und `reveal` (Z. 191-194) gleich berechnet. Dazu gibt es zwei `pointerdown`- und zwei `click`-Listener auf dem Strip (Z. 159/335, 180/336) mit zwei Schwellen (`DRAG` = 5, `TAP` = 8), die zusammen entscheiden, ob ein Klick zählt. Lösung: einen Helfer `cardStart(card)` einführen und die Klick-oder-Drag-Entscheidung in einem einzigen Listenerpaar führen. |
| review-32a1556a05 | hardcoded | could | src/Reviews.astro:151 | `labels.prev`/`labels.next` dienen zwei Zwecken mit verschiedener Bedeutung: Die Strip-Pfeile springen mehrere Karten weit (Fallback „Previous reviews“), die Pfeile der großen Ansicht genau eine (Fallback „Previous review“, Z. 193). Eine Website kann nur einen Text setzen, und `types.ts` beschreibt ihn als „Vorherige Bewertung“, was für den Strip nicht stimmt. Lösung: getrennte, optionale Labels (z. B. `stripPrev`/`stripNext`), die auf `prev`/`next` zurückfallen. |
| review-17a0ab5454 | maintainability | could | test/fixture/.astro/content.d.ts:1 | Astro erzeugt `test/fixture/.astro/` (279 + 2 Zeilen) beim Build. Die Dateien sind trotzdem eingecheckt und ändern sich mit jeder Astro-Version, was Diffs ohne Inhalt erzeugt. Lösung: `.astro/` in die `.gitignore` aufnehmen und die Dateien aus dem Index nehmen. |
| review-96c169035d | naming | could | src/slider.ts:382 | `let_go` ist snake_case, der Rest der Datei camelCase. Lösung: in `release` oder `endSwipe` umbenennen. |

## Scanners

| Tool | Status | Findings | Note |
|---|---|---|---|
| gitleaks | ran | 0 |  |
| semgrep | ran | 6 |  |
| phpstan | skipped | 0 | not applicable: no phpstan.neon(.dist) |
| composer-audit | skipped | 0 | not applicable: no composer.lock |
| npm-audit | ran | 3 | lockfiles: package-lock.json; against https://registry.npmjs.org/, repository .npmrc ignored |
| osv-scanner | ran | 3 | lockfiles: package-lock.json; not covered: vendored C/C++ code, untracked files |
| dart-analyze | skipped | 0 | not applicable: no pubspec.yaml |
| mcp-pinning | ran | 0 |  |
