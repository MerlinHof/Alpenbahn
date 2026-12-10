# Alpenbahn

**Eine kleine Alpenbahn im Papercraft-Stil.** Ein roter Zug mit fünf Wagen fährt durch ein dreidimensionales Alpendiorama aus matten Bergflanken, kantigen Tannen und langen Schatten.

## Spielen

<strong><a href="https://merlinhof.github.io/Alpenbahn/" target="_blank" rel="noopener noreferrer">Alpenbahn direkt im Browser spielen</a></strong>

Für den lokalen Start [das Projekt als ZIP herunterladen](https://github.com/MerlinHof/Alpenbahn/archive/refs/heads/main.zip) und **`index.html`** in einem Browser mit WebGL öffnen. Kein Build, Server oder Internetzugang nötig.

| Steuerung | Aktion |
| --- | --- |
| Ziehen / mit einem Finger wischen | Um den Zug drehen |
| Rechts-, Mittel- oder Umschalt-Ziehen | Bildausschnitt verschieben, weiterhin dem Zug folgen |
| Scrollen / mit zwei Fingern zoomen | Abstand zum Zug ändern |
| Auf die Uhr klicken oder tippen | Eine Spielstunde vorspulen |

## Licht und Kamera

Ein Spieltag dauert **5 echte Minuten**. Die Sonnenbahn steht für **47,3° Nord** und eine feste Sonnendeklination von **+14°**: Die Sonne steigt im Osten auf, erreicht zu Mittag rund **57°** Höhe über dem Südhorizont und geht im Westen unter. Die Berge können sie je nach Blickwinkel verdecken. Schatten folgen der Sonne; in der Dämmerung wird das Licht wärmer, nachts erscheinen Sterne und der Zug beleuchtet die Strecke: Sanftes Licht fällt aus jedem Seitenfenster, zwei Scheinwerfer leuchten die Strecke aus, und am Zugschluss glimmen rote Lichter. Der Zug fährt bis zu 60 km/h. Auf jeder Runde bremst er am beleuchteten Bahnsteig **Alpensee** ab, hält fünf Sekunden und fährt sanft wieder an.

Der Kameradrehpunkt folgt immer dem Zug. Verschieben ändert den Bildausschnitt, ohne die Kamera an der Landschaft zu verankern.

## Projekt

- `index.html` – Einstieg und Bedienoberfläche
- `styles/main.css` – Layout und Tag-/Nacht-Oberfläche
- `src/main.js` – Diorama, Zug und Kamerasteuerung
- `src/motion.js` – Bremsen, Halt und Anfahrt an der Station
- `src/solar.js` – Spieluhr und Sonnenposition
- `src/light.js` – Himmel, Schatten und Lichtstimmung
- `vendor/` – mitgeliefertes Three.js (MIT, Lizenz separat)
- `test/` – Tests mit `node --test`

Der mitgelieferte Three.js-Code steht unter der MIT-Lizenz in `vendor/LICENSE-three.txt`.
