# Datei zu Markdown

Machen Sie aus einem PDF, einem Word-Dokument oder einer Tabelle sauberes Markdown, für Ihre Notizen oder für eine KI. Mit Überschriften, Listen und Tabellen.

> Wandeln Sie eine PDF-, .docx- oder .xlsx-Datei im Browser in Markdown um. Behält Überschriften, Listen, Tabellen, Links und Fußnoten und sagt, was weggelassen wurde. Für Notizen, Wikis und KI-Prompts. Gescannte Seiten haben keinen Text zum Umwandeln. Kein Upload.

Dies ist ein interaktives Browser-Werkzeug unter https://abox.tools/de/pdf-in-markdown-umwandeln/. Dateien werden auf dem Gerät verarbeitet, auf dem dieser Browser läuft. Bewusstes Teilen und optionale Netzwerkfunktionen werden auf der Seite erklärt. Hier folgt die schriftliche Erklärung; zum Benutzen öffnen Sie die Adresse.

## Ihre Dateien werden **in Ihrem Browser verarbeitet**. Kein Upload zur Verarbeitung.

Die Datei wird von JavaScript in diesem Tab geöffnet und umgewandelt. Wer Markdown will, entscheidet meist gerade, was eine KI zu sehen bekommt, und diese Entscheidung ist wenig wert, wenn die ganze Datei schon an einen Konverter geschickt wurde.

- ✗ Kein Upload
- ✗ Keine Seitengrenze
- ✗ Kein Konto
- ✓ Funktioniert offline
- ✓ Quelloffen

## So wandeln Sie eine Datei in Markdown um

1. **Legen Sie die Datei ab.** Ein PDF, eine `.docx` oder eine `.xlsx`. Mehrere auf einmal werden nacheinander umgewandelt.
2. **Lesen Sie, was weggelassen wurde.** Bilder, Kommentare, nachverfolgte Löschungen, ausgeblendete Blätter und Seiten ohne Text werden über dem Ergebnis gezählt.
3. **Sehen Sie das Ergebnis durch.** Vor allem bei einem PDF, wo Überschriften und Tabellen aus der Anordnung der Seite erschlossen werden.
4. **Kopieren oder speichern Sie es.** Als `.md`-Datei, oder alle zusammen in einem ZIP.

## Die ausführliche Fassung

[So wandeln Sie ein Dokument in Markdown um](https://abox.tools/de/ratgeber/dokument-in-markdown-umwandeln/): Sauberes Markdown aus einem PDF, einer .docx oder .xlsx für Notizen, ein Wiki oder einen KI-Prompt. Von welcher Datei Sie ausgehen sollten, was verloren geht, wie Sie Tabellen und Überschriften prüfen und was bei einem Scan zu tun ist.

## Auch im Werkzeugkasten

- [Belege und Rechnungen auslesen](https://abox.tools/de/belege-rechnungen-auslesen/): Fotos auslesen, Felder und Ausschnitte prüfen und komprimierte Anhänge mit Summen für Ihre E-Mail-App vorbereiten.
- [Bilder in PDF](https://abox.tools/de/bilder-in-pdf-umwandeln/): Ihre Bilder in ein einziges Dokument packen.
- [Dokumentenscanner](https://abox.tools/de/dokumente-scannen/): Fotografieren Sie die Seite. Zurück kommt etwas, das wie gescannt aussieht.
- [Ausweiskopie](https://abox.tools/de/ausweis-kopieren/): Beide Seiten der Karte auf einem Blatt, in Originalgröße.

## Fragen

### Kann es ein gescanntes PDF umwandeln?

Nein. Ein Scan ist ein Bild einer Seite, und diese Seite liest Text. Sie sagt Ihnen, wenn ein PDF oder einige seiner Seiten keinen haben. Kann Ihr Scanner oder Ihr PDF-Programm Text erkennen, lassen Sie das zuerst laufen und wandeln Sie die neue Datei um.

### Welche Dateien nimmt es?

PDF, Word (`.docx`) und Excel (`.xlsx`), auch mit Makros, die ignoriert werden. Ältere `.doc`- und `.xls`-Dateien müssen zuerst im neuen Format gespeichert werden, und ein Passwort muss vorher weg.

### Warum ist eine Überschrift oder eine Tabelle falsch?

Ein PDF sagt nicht, was eine Überschrift, eine Liste oder eine Tabelle ist. Es kennt nur Buchstaben an Stellen auf einer Seite, also wird das erschlossen: Größere Buchstaben sind eine Überschrift, und Stücke, die untereinander ausgerichtet sind, eine Tabelle. Die meisten Berichte kommen gut heraus, Zeitschriftenseiten und Formulare oft nicht. Wenn Sie die Word-Datei haben, wandeln Sie stattdessen diese um.

### Was geschieht mit Bildern und Diagrammen?

Sie werden weggelassen und gezählt. Hat ein Bild in einem Word-Dokument eine Beschreibung, steht diese an seiner Stelle.

### Was macht es mit nachverfolgten Änderungen und Kommentaren?

Sie bekommen das Dokument, als wären alle Änderungen angenommen. Gelöschter Text, ausgeblendeter Text und Kommentare werden weggelassen, damit Sie sie niemandem aus Versehen geben, und Sie erfahren, wie viele es waren.

### Bleiben Formeln in einer Tabelle erhalten?

Sie bekommen das Ergebnis, das Excel zu jeder Formel gespeichert hat, und nicht die Formel. Datumsangaben werden als Jahr-Monat-Tag geschrieben, und Prozentwerte behalten ihr Zeichen. Ausgeblendete Blätter und Zeilen werden weggelassen und gezählt.

### Wird meine Datei hochgeladen?

Nein. Sie wird von JavaScript in diesem Tab umgewandelt, und die Seite hat keinerlei Netzfunktion. Es funktioniert mit gezogenem Netzstecker. Wenn Sie das Ergebnis in einen KI-Chat einfügen, verlässt es dort Ihr Gerät.

### Ist das kostenlos, und gibt es eine Grenze?

Es ist kostenlos, ohne Konto und ohne Seitengrenze. Aus einer Arbeitsmappe kommen höchstens 300.000 Zellen. Die Seite trägt Werbung, und die bezahlt sie; die Werbung bekommt nichts über Ihre Datei.

## So lässt sich das Datenschutzversprechen nachprüfen

- **Die Verarbeitung findet in diesem Browser statt.** Dieses Werkzeug verarbeitet Eingaben und Ergebnisse im Browser. Sein Verarbeitungscode lädt sie nicht zur Verarbeitung hoch. Content-Security-Policy begrenzt Ressourcen und Verbindungsziele; erlaubte Hosts können jedoch Anfragen empfangen. Die Richtlinie prüft keine Nutzdaten und beweist allein keine ausbleibende Übertragung. Vergleichen Sie Quelltext und konkrete Anfragen oder führen Sie die lokale Operation ohne Verbindung aus.
- **Nichts in der Datei wird ausgeführt oder als Seite angezeigt.** Makros werden nicht einmal geöffnet. Das Ergebnis ist reiner Text in einem Feld, und HTML, das im Dokument stand, wird maskiert, sodass es Text bleibt, wo immer Sie es einfügen.
- **Was Google lädt und was Google nicht bekommt.** Die Werbe- und Messskripte kommen von Google. Keinem davon wird ein Wort der Datei übergeben, ihr Name oder ihre Länge. Jede Zeile, die eine liest, kommt von dieser Domain selbst und steht im Repository.
- **Es funktioniert offline.** Trennen Sie die Netzverbindung, und das Werkzeug bleibt unverändert, weil darin nie ein Schritt über das Netz vorgesehen war. Einen einfacheren Beweis gibt es nicht.

**Prüfen Sie es selbst.** Nichts davon müssen Sie uns glauben. Ein Build-Skript erzeugt diese Seite aus den Vorlagen und der Konfiguration im Repository, und dieses Skript können Sie lesen und selbst ausführen. Das Ergebnis liegt im Branch `dist`. Vergleichen Sie also, was ausgeliefert wird, mit dem, was ein Build der Quellen hervorbringt: https://github.com/A-Box-of-Tools/website

Zuerst lesenswert sind `config/site.toml` für die Content-Security-Policy und `src/from-pdf.js`, `src/from-word.js` und `src/from-excel.js` dafür, wie jede Art von Datei gelesen wird.
