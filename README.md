# Alpenbahn

<img src="./assets/alpenbahn-steam.svg" width="244" alt="Dampflok vor den Alpen">

Eine grüne Dampflok, fünf rote Wagen und **11,1 Kilometer durch ein Alpendiorama aus Papier**. Fahr im Führerstand mit, schau aus dem Abteilfenster oder setz dich auf eine Bank am See und warte, bis der Zug wieder vorbeikommt.

[Direkt im Browser spielen](https://merlinhof.github.io/Alpenbahn/) · [Offline-Version herunterladen](https://github.com/MerlinHof/Alpenbahn/archive/refs/heads/main.zip)

![Die Dampflok am Silberalpsee vor der Holzbrücke](./assets/panorama.jpg)

Die Strecke hat **12 Halte**. Die kleine Schleife bei **Uferweid** führt an einer blühenden Uferwiese vorbei. Auf der großen Schleife öffnet sich bei **Gratwies** der Blick über die Almmatten, bevor die Bahn am **Lärchensee** wieder ans Wasser kommt.

Abseits der Bahn stehen verfallene Mühlen, alte Kapellen und Mauerreste zwischen einzelnen großen Findlingen. In den Dörfern führen Steinwege an Holzstapeln, Wäscheleinen, Obstbäumen und Schafweiden vorbei. Kleine, nach Süden geneigte Solaranlagen sitzen bei Gratwies, Tannenried und Uferweid.

An den Halten gibt es kleine Dinge zu entdecken: Blumentröge, eine Wetterhütte auf dem Bahnsteig und an den Steinwegen Picknickplätze, Aussichtsbänke und hölzerne Vogelbeobachtungsstände. Bei Schnee werden die Dächer und Bänke weiß, die Sitze unter den Dächern bleiben geschützt. Einige Holzbänke stehen weit abseits im Gebirge oder über dem See. Tannenried, Uferweid und Waldhöhe haben zusätzliche Häuser und Gassen; die kleinen Weiler behalten ihren Charakter.

## Spielen

Für den lokalen Start [das Projekt als ZIP herunterladen](https://github.com/MerlinHof/Alpenbahn/archive/refs/heads/main.zip) und **`index.html`** in einem Browser mit WebGL öffnen. Kein Build, Server oder Internetzugang nötig. Der Ladebildschirm erscheint zuerst und zeigt beim Aufbau an, woran das Spiel gerade arbeitet. Bei jedem Start wartet der Zug fünf Sekunden an einem zufällig gewählten Bahnhof; der zuletzt verwendete Startbahnhof wird ausgelassen, sofern der Browser ihn speichern kann.

| Steuerung | Aktion |
| --- | --- |
| **P** oder Einstellungen → Postkarte speichern | Aktuelle 3D-Ansicht als PNG ohne Bedienelemente speichern |
| Ziehen / mit einem Finger wischen | Um den Zug drehen |
| Rechts-, Mittel- oder Umschalt-Ziehen | Bildausschnitt verschieben, weiterhin dem Zug folgen |
| Scrollen / mit zwei Fingern zoomen | Abstand zur Lok ändern |
| Reliefkarte antippen | Die feste Reliefansicht öffnet sich animiert fast bildschirmfüllend. Erst dort lässt sie sich drehen; der Maßstab bleibt beim Drehen gleich. Tippen auf die Karte versetzt den Zug; außerhalb tippen oder Escape schließt ohne Sprung. |
| Auf die Uhr klicken oder tippen | Eine Spielstunde vorspulen |
| Wettersymbol antippen | Automatisches Wetter oder eine Wetterlage für die eigene Fahrt wählen |
| Tacho gedrückt halten | Bis zu 250 km/h ohne Stationshalte; loslassen für Normalbetrieb |
| Grafiktaste | Niedrig, Mittel, Hoch oder Ultra wählen; die Wahl bleibt gespeichert |
| Kamerataste | Außenansicht, Führerstand, Fenster links und Fenster rechts wechseln |
| Haus oder Holzbank anklicken oder antippen | Einen Innenraum besuchen oder sich mit Blick auf die Landschaft hinsetzen. Umsehen geht per Ziehen; Kamerataste oder Escape führt zurück zum Zug. |
| In einer Innenansicht ziehen oder mit zwei Fingern am Trackpad wischen | Den Blick am Sitzplatz drehen (auch mit den Pfeiltasten; Pos1 richtet ihn wieder aus) |

Schneefall hinterlässt nach etwa 2½ Minuten eine Schneedecke auf Wiesen, Baumkronen, Felsen, Dächern und dem offenen Gleisbett. Auf Brücken und Schwellen bleibt Schnee liegen; in Tunneln bleibt das Gleis geschützt. Sie bleibt nach dem letzten Schneefall mindestens zwölf Spielstunden liegen und taut danach langsam ab, bei Sonne oder Regen etwas schneller. Der Zug sammelt seinen eigenen Schnee; im Tunnel kommt keiner hinzu. Im Standardmodus **Automatisch** folgt das Wetter der echten Uhrzeit (UTC). Eine manuelle Auswahl gilt nur für die aktuelle Fahrt. Wer gleichzeitig spielt, erlebt dieselbe Wetterlage, auch wenn die Spieluhr vorgespult wurde. Ein Regen- oder Schneeschauer wird oft von Wolken oder Nebel angekündigt, aber nicht immer. Schnee ist morgens und nachts wahrscheinlicher. Bei Regen bilden sich auf ebenen Stellen Pfützen, die langsam wieder trocknen. Regentropfen laufen am Zugfenster im Stand senkrecht und bei der Fahrt schräg nach hinten.

## Unterwegs

| Über den Silbersee | Morgen in Uferweid |
| --- | --- |
| ![Rote Wagen auf dem geschwungenen Seeviadukt](./assets/viadukt.jpg) | ![Der Zug über der Schafweide zwischen Tannen und Bergsee](./assets/uferweid.jpg) |

## Was sich beim Zeichnen geändert hat

Die Bahn prüft, ob ein Bergrücken einen ganzen Geländeabschnitt verdeckt. Kann man auch nur durch eine Lücke schauen, bleibt der Abschnitt erhalten. In Tunneln und bei den Spiegelungen auf Ultra entfällt dieser Test. Die Schienenköpfe folgen in der Ferne weiterhin derselben vermessenen Kurve. Steg und Fuß der Schiene, einzelne Fassadenbretter und kleine Wiesenblüten kommen erst in der Nähe hinzu.

Die Sonne wirft beim Heranzoomen feinere Schatten. Auf **Mittel** verteilen sich die 2048 Bildpunkte der Schattenkarte in der Nahansicht auf 84 statt bisher rund 178 Welteinheiten. Der Rand geht weich ins Umgebungslicht über. Die kleinere abgedeckte Fläche ist der Preis für mehr Details am Zug.

### Vergleich mit [6f396f6](https://github.com/MerlinHof/Alpenbahn/commit/6f396f6cf30838b179970674c4913f4429c42558)

**2,24-facher Durchsatz** über sechs Ansichten im lokalen Softwaretest. Die Summe der sechs Medianwerte sank bei den Zeichenaufrufen um 48 % und bei den Dreiecken um 63 %.

| Ansicht | Bisher (ms/Bild) | Jetzt (ms/Bild) | Faktor |
| --- | ---: | ---: | ---: |
| Alpensee | 878,4 | 440,2 | 2,00× |
| Silberalpsee | 590,9 | 261,2 | 2,26× |
| Uferweid | 1213,4 | 570,7 | 2,13× |
| Lärchensee | 593,0 | 230,8 | 2,57× |
| Seebrugg | 811,4 | 347,7 | 2,33× |
| Waldhöhe, Führerstand bei Nacht | 1273,7 | 542,4 | 2,35× |

Gemessen mit Three.js r160 und ANGLE/SwiftShader über EGL auf Apple Silicon, 960 × 540, mobile Szene, Mittel, klarer Himmel, ohne MSAA. Je Ansicht sieben Bilder entlang der Strecke, die ersten zwei zum Aufwärmen. Die Zeit umfasst den Aufruf von `render` bis zum Abschluss der GPU-Befehle mit `glFinish`. Gesamtfaktor aus dem Verhältnis der summierten Medianzeiten. Die Messung erfasst weder die Browseroberfläche noch die Bildrate auf einem iPhone. Sie ist eine kurze Stichprobe.

## Performance-Diagnose

Mit `?diagnostics=1` am Ende der Spieladresse wird eine kleine Diagnoseanzeige eingeblendet. Sie zeigt FPS, tatsächliche Renderauflösung, CPU-seitige Framezeit, Draw Calls, Dreiecke und GPU-Ressourcen (Geometrien/Texturen). Die CPU-Zeit ist keine GPU-Zeitmessung. Im normalen Spiel bleibt die Anzeige deaktiviert. Zum Vergleichen verschiedener Grafikstufen jeweils denselben Streckenabschnitt, dieselbe Kamera und dasselbe Wetter verwenden.

`test/browser-benchmark.cjs` vergleicht zwei Checkouts in Chromium mit Software-WebGL ab Uferweid bei klarem Wetter. Der separate Browser-Test benötigt Playwright. Er lässt sich über den GitHub-Workflow „Browser performance comparison“ starten. Mit `ALPEN_BENCH_CLOCK_SKIPS=12` lässt sich dieselbe Messung nachts starten.

## Licht und Kamera

Ein Spieltag dauert **25 echte Minuten**. Die Sonnenbahn steht für **47,3° Nord** und eine feste Sonnendeklination von **+14°**: Die Sonne steigt im Osten auf, erreicht zu Mittag rund **57°** Höhe über dem Südhorizont und geht im Westen unter. Die Berge können sie je nach Blickwinkel verdecken. Schatten folgen der Sonne; in der Dämmerung wird das Licht wärmer, nachts erscheinen Sterne. Die Wartehäuschen haben fünf kleine warme Deckenleuchten. Die Lampen im Zug, in Häusern und an Stationen reagieren auf die Umgebungshelligkeit statt auf eine feste Uhrzeit. Sie blenden in einer echten Sekunde ein oder aus, und die Zugbeleuchtung reagiert auch auf Tunnel: Ein durchgehendes warmes Lichtband pro Wagen scheint durch die rechteckigen Fensteröffnungen, zwei Scheinwerfer leuchten die Strecke aus, und am Zugschluss glimmen rote Lichter. Normal fährt der Zug bis zu 67 km/h. Wer den Tacho hält, beschleunigt auf bis zu 250 km/h und fährt durch die Stationen. Nach dem Loslassen hält er am nächsten Bahnhof, den er noch sanft anbremsen kann. Im Normalbetrieb hält er in **Alpensee**, **Tannenried**, **Spiegelalp**, **Waldhöhe**, **Uferweid**, **Seewind**, **Gratwies**, **Lärchensee**, **Seebrugg**, **Hochalm**, **Silberalpsee** und **Hintergrat** jeweils fünf Sekunden und fährt sanft wieder an.

Die grüne Dampflok hat einen genieteten Rauchkammerverschluss, messingfarbene Leitungen und rote Speichenräder und eine kleinere Vorlaufachse. Kuppelstangen und Kolben folgen der Drehung der Räder. Aus dem Schornstein steigen kleine Dampfstöße und größere, auseinanderziehende Wolken. Mittel ist die Voreinstellung auf dem Handy, Hoch am Desktop. Hoch und Ultra nutzen bis zu 4096 × 4096 Pixel für den Sonnenschatten. Ultra konzentriert die Schatten in der normalen Außenansicht stärker auf den Zug und erhöht die Auflösung für Scheinwerfer und Innenlicht. Niedrig, Mittel und Hoch zeigen mattblaues Wasser. Nur Ultra rendert die Umgebungsspiegelung auf Seen und Flüssen in jedem Bild. Die fünf Deckenleuchten werfen je einen eigenen Lichtkegel; jedes Wartehäuschen und jeder Bahnsteig bleiben unabhängig vom Zug beleuchtet.

**Klang.** Beim Anfahren erklingt eine zweistimmige Dampfpfeife. Vom gegenüberliegenden Hang kommt ein leiseres, dunkleres Echo zurück. Nachts pfeift die Lok leiser. Auf der Brücke wechselt jeder Wagen einzeln seinen Rollklang. Die Dampfstöße folgen der Fahrt und lassen der Landschaft akustisch Raum; Wagen rollen, klackern über Schienenstöße und knarren bei Fahrt. Ufer, Bäche, Wind, Regen und Tierstimmen kommen aus der Landschaft. In Wagen, Häusern und Tunneln ändern sich Dämpfung und Nachhall. Auf iPhone und iPad startet der Ton bewusst über das Lautsprechersymbol. In anderen Browsern kann schon die erste Interaktion den Ton starten. Unter **Einstellungen → Ton aus** lässt er sich dauerhaft stummschalten. **Hintergrundmusik** schaltet die leise, eigens komponierte Musik separat aus. Alle Klänge werden lokal erzeugt; es gibt keine externen Audiodateien.

Die Außenkamera dreht und zoomt um die Dampflok. Die Innenkameras sitzen direkt im Führerstand oder im mittleren Wagen; der Blick geht durch große Fensteröffnungen. Die Wagen haben durchgehende Eckverkleidungen, eingelassene Fensterrahmen und Innenräume mit Holzvertäfelung, Vorhängen, Tischen und Gepäckablagen. Feine Papierfasern und im Wind schwingende Baumkronen beleben das Diorama. Die Seen schneiden als horizontale Wasserflächen durch die tieferen Teile der Landschaft. Die Gleise folgen dem vorab erzeugten Gelände: sanfte Steigungen, schmale Einschnitte und niedrige Dämme statt künstlich aufgeschütteter Hänge. Wo mehr Luft unter der Strecke bleibt, tragen offene Holzstützen oder der steinerne Seeviadukt die Bahn. Zwei ausgemauerte Tunnel führen unter den Bergflanken hindurch. Im Westen führt die Strecke offen durchs Tal, am Silberalpsee und am Weiler Hintergrat vorbei und um den Spiegelgrat herum. Über die westliche Seenkette erreicht sie wieder die offene Talterrasse in Spiegelalp. Seebrugg liegt am Fuß des östlichen Bergrückens. Wärterhäuschen und rot markierte Pfosten säumen die Strecke. Blumenwiesen, Trockenmauern, Rehe, Vogelschwärme und nächtliche Glühwürmchen beleben das Tal. Enten ziehen über die Seen, am Ufer stehen kleine Stege und entlang der Strecke fällt warmes Licht aus den offenen Fensterrahmen der Berghäuser. Zwischen Fichten wachsen Lärchen und Birken. Schilf und Ufersteine säumen die Seen; weiter oben liegen kleine Geröllfelder. In den Dörfern stehen Schindelchalets, Blockhütten und Höfe neben kleineren Werkstätten und Wohnhäusern. Vor den Türen wechseln sich Holzstapel, Gärten, Straßenlaternen und dunkle Veranden ab. Zusammenhängende, mit Naturstein gepflasterte Wege führen zu Bahnsteigen, Bänken, Haustüren und Weidetoren. Zäune fassen Gärten und Weiden ein; auf den Weiden stehen Unterstände und Tränken. Abseits der Gleise liegen Bergseen, mäandernde Bäche, farbige Almwiesen, Geröllfächer und unregelmäßige Waldgürtel mit Totholz. An höheren Hängen wachsen Latschen zwischen Steinmännchen und Felsbrocken. Alte Trockenmauern, Heuwiesen und kleine Rastplätze am Ufer liegen auch fernab der Bahn. Rinder grasen auf den Wiesen, und die Enten schwimmen eigene Bahnen. Markierte Pfade mit Holzgeländern ziehen sich durch die Wiesen.

## Projekt

- `index.html` – Einstieg und Bedienoberfläche
- `styles/main.css` – Layout und Tag-/Nacht-Oberfläche
- `src/main.js` – Diorama, Zug und Kamerasteuerung
- `src/running-gear.js` – Speichenräder, Kuppelstangen und Kolben
- `src/steam.js` – animierte Dampfwölkchen
- `src/scenery.js` – Sichtprüfung an Bergrücken, Geländezellen und Detailstufen
- `src/performance.js` – Rendergrenzen und Schattentakt für Mobilgeräte
- `src/motion.js` – Bremsen, Halt und Anfahrt an der Station
- `src/route.js` – Streckenkorridor, Haltestellen und Seen
- `src/terrain.js` – unabhängiges Gelände und Wasserflächen
- `src/alignment.js` – Streckenvermessung und Höhenprofil
- `src/backcountry.js` – Wald, Fels, Blüten, Totholz und Uferdetails abseits der Strecke
- `src/landscape-detail.js` – Schilfgürtel, Geröll und markierte Wanderpfade
- `src/wildlife.js` – Wiesen, Wanderwegdetails und Tiere
- `src/interior.js` – Führerstand, Sitzwagen und Innenkameras
- `src/paper.js` – Papieroberflächen und Wind in den Baumkronen
- `src/lamps.js` – Umgebungshelligkeit und weiche Lampenübergänge
- `src/look.js` – sanftes Umschauen im Zug
- `src/village.js` – Häuser, Enten, Uferstege und Rauch aus den Kaminen
- `src/tunnel.js` – Felsentunnel und gemauerte Portale
- `src/aperture.js` – Lichtbänder und Licht durch echte Fensteröffnungen in Zug und Häusern
- `src/paths.js` – zusammenhängende Wege, die Wasser und steile Hänge umgehen
- `src/enclosure.js` – Gärten und Weiden mit Toren und hangfolgenden Zäunen
- `src/visit.js` – Häuser per Maus oder Touch besuchen
- `src/solar.js` – Spieluhr und Sonnenposition
- `src/light.js` – Himmel, Schatten und Lichtstimmung
- `vendor/` – mitgeliefertes Three.js (MIT, Lizenz separat)
- `test/` – Tests mit `node --test`

Der mitgelieferte Three.js-Code steht unter der MIT-Lizenz in `vendor/LICENSE-three.txt`.

**Bildrate auf Mobilgeräten.** Niedrig, Mittel und Hoch passen bei anhaltend niedriger Bildrate die interne Auflösung an. Landschaftsdetails, Lampen und Schattenauflösung bleiben erhalten. Ultra behält die gewählte Auflösung und die Wasserreflexionen. Die aktuelle Bildrate steht in den Einstellungen.

**Streckenkarte.** Die kleine Reliefvorschau ist ein statisches Bild ohne Zugmarker. Erst beim Öffnen wird die interaktive 3D-Karte aufgebaut. Darin zeigt der Marker die Zugposition direkt auf dem gezeichneten Gleis.
