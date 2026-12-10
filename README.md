# Firn · Alpenbahn

**Eine kleine Alpenbahn im Papercraft-Stil.** Ein roter Zug mit fünf Wagen fährt durch ein dreidimensionales Alpendiorama aus matten Bergflanken, kantigen Tannen und langen Schatten.

## Spielen

Das Repository ist privat. Ein öffentlicher GitHub-Pages-Link wird erst eingerichtet, wenn die Veröffentlichung der Browserfassung freigegeben ist.

Für den lokalen Start [das Projekt als ZIP herunterladen](https://github.com/MerlinHof/firn-alpenbahn/archive/refs/heads/main.zip) und **`index.html`** in einem Browser mit WebGL öffnen. Kein Build, Server oder Internetzugang nötig.

| Steuerung | Aktion |
| --- | --- |
| Ziehen / mit einem Finger wischen | Um den Zug drehen |
| Rechts-, Mittel- oder Umschalt-Ziehen | Bildausschnitt verschieben, weiterhin dem Zug folgen |
| Scrollen / mit zwei Fingern zoomen | Abstand zum Zug ändern |
| **Mitfahren** / **Übersicht** oder C | Nahansicht / höhere und weitere Ansicht, beide folgen dem Zug |
| Leertaste / Pfeiltasten | Pause / Geschwindigkeit ändern |

## Licht und Kamera

Ein Spieltag dauert **5 echte Minuten**. Die Sonnenbahn steht für **47,3° Nord** und eine feste Sonnendeklination von **+14°**: Die Sonne steigt im Osten auf, erreicht zu Mittag rund **57°** Höhe über dem Südhorizont und geht im Westen unter. Die Berge können sie je nach Blickwinkel verdecken. Schatten folgen der Sonne; in der Dämmerung wird das Licht wärmer, nachts erscheinen Sterne und die Zugbeleuchtung. Die Uhr läuft auch bei pausiertem Zug weiter.

Der Kameradrehpunkt folgt dem Zug in beiden Ansichten. Verschieben ändert den Bildausschnitt, ohne die Kamera an der Landschaft zu verankern.

## Projekt

- `index.html` – Einstieg und Bedienoberfläche
- `styles/main.css` – Layout und Tag-/Nacht-Oberfläche
- `src/main.js` – Diorama, Zug und Kamerasteuerung
- `src/solar.js` – Spieluhr und Sonnenposition
- `src/light.js` – Himmel, Schatten und Lichtstimmung
- `vendor/` – mitgeliefertes Three.js (MIT, Lizenz separat)
- `test/` – Tests mit `node --test`

Firn ist ein privates Projekt. Der mitgelieferte Three.js-Code steht unter der MIT-Lizenz in `vendor/LICENSE-three.txt`.
