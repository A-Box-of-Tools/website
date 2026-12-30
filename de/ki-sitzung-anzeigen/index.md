# KI-Sitzungs-Betrachter & -Schwärzer

Öffnen Sie eine Sitzungsdatei, lesen Sie sie als Gespräch, und speichern Sie eine Kopie ohne die Schlüssel, Passwörter und Namen darin.

> Öffnen Sie eine JSONL-Sitzungsdatei aus Claude Code oder Codex und lesen Sie sie als Gespräch. Findet API-Schlüssel, Passwörter, E-Mail-Adressen und Namen, lässt Sie jeden Fund prüfen und speichert eine geschwärzte Kopie als JSONL, Markdown oder HTML. Kein Upload.

Dies ist ein interaktives Browser-Werkzeug unter https://abox.tools/de/ki-sitzung-anzeigen/. Dateien werden auf dem Gerät verarbeitet, auf dem dieser Browser läuft. Bewusstes Teilen und optionale Netzwerkfunktionen werden auf der Seite erklärt. Hier folgt die schriftliche Erklärung; zum Benutzen öffnen Sie die Adresse.

## Ihre Sitzungen werden **in Ihrem Browser verarbeitet**. Kein Upload zur Verarbeitung.

Eine Sitzung enthält mehr als das Gespräch: die Dateien, die ein Agent gelesen hat, die Ausgabe jedes Befehls, Ihre Ordnernamen und alles, was eingefügt wurde. Diese Seite liest sie mit JavaScript in diesem Tab. Sie hat keinerlei Netzfunktion, es gibt also keinen Ort, an den die Sitzung gehen könnte.

- ✗ Kein Upload
- ✗ Kein Konto
- ✗ Nichts darin wird ausgeführt
- ✓ Funktioniert offline
- ✓ Quelloffen

## So geben Sie eine KI-Coding-Sitzung weiter, ohne Ihre Schlüssel weiterzugeben

1. **Wählen Sie die Sitzungsdatei.** Claude Code bewahrt sie unter `~/.claude/projects/` auf, Codex unter `~/.codex/sessions/`. Jede ist eine einzelne `.jsonl`-Datei.
2. **Gehen Sie durch, was gefunden wurde.** Schlüssel, Passwörter, Karten- und Ausweisnummern und E-Mail-Adressen sind schon für Sie ausgewählt. Namen, Anschriften und manche Telefonnummern sind Vermutungen: Sie sind als solche gekennzeichnet, bleiben Ihrer Entscheidung überlassen, und zu jeder sehen Sie die Wörter ringsum.
3. **Lesen Sie es, und ergänzen Sie, was übersehen wurde.** Das Gespräch steht unter der Liste, und jede Ersetzung ist darin gekennzeichnet. Markieren Sie den Namen eines Kunden oder eines Projekts, und nehmen Sie auch den heraus.
4. **Speichern Sie die Kopie.** Als JSONL für ein Programm, das Sitzungen liest, als Markdown für ein Issue oder ein Dokument, oder als eine einzelne Webseite, die jeder öffnen kann. Die Originaldatei wird nicht verändert.

## Die ausführliche Fassung

[So teilen Sie eine KI-Coding-Sitzung, ohne Ihre Geheimnisse zu teilen](https://abox.tools/de/ratgeber/ki-coding-sitzung-teilen/): Wo Claude Code und Codex Sitzungsdateien aufbewahren, was außer dem Gespräch darin steht, wie Sie Schlüssel, Passwörter und Namen vor dem Teilen herausnehmen und was zu tun ist, wenn ein echter Schlüssel darin war.

## Auch im Werkzeugkasten

- [Text für KI schwärzen](https://abox.tools/de/text-fuer-ki-schwaerzen/): Tauschen Sie Namen, Telefonnummern, E-Mail-Adressen und Kontonummern vor dem Einfügen gegen Platzhalter, und machen Sie daraus in der Antwort wieder die echten Wörter.
- [Zahlenentdecker](https://abox.tools/de/zahlen-veranschaulichen/): Tippen Sie eine beliebige Zahl ein und sehen Sie ihr beim Wachsen zu: ein Bücherstapel, ein Wasserguss, ein Sternenhimmel, ein Sandhaufen, ein sehr langes Zählen.
- [Vergrößerungsrechner](https://abox.tools/de/vergroesserung-berechnen/): Tippen Sie die Zahlen ein, die auf einem Teleskop, einem Fernglas, einem Mikroskop oder einer Lupe stehen, und sehen Sie maßstabsgetreu das Bild, das sie ergeben.
- [JSON-Formatierer](https://abox.tools/de/json-formatieren/): JSON, XML, HTML, CSS und YAML, formatiert oder umgewandelt. Nichts davon wird in den Server eines anderen eingefügt.

## Fragen

### Wird meine Sitzung irgendwohin hochgeladen?

Nein. Die Datei wird von JavaScript in diesem Tab gelesen, und die Seite hat keinerlei Netzfunktion. Ihre `Content-Security-Policy` nennt jede Adresse, die sie kontaktieren darf, und keine davon gehört zu dieser Website. Trennen Sie die Internetverbindung, und es funktioniert weiterhin.

### Findet es jedes Geheimnis?

Nein, und nichts, was nach Mustern sucht, kann das. Es erkennt die Schlüssel von etwa zwanzig Diensten daran, wie sie beginnen, Werte neben einem Wort wie `password` oder `token`, Blöcke mit privaten Schlüsseln, Passwörter in Webadressen und Zahlen mit einer Prüfziffer. Solche Stichwörter kennt es nur auf Englisch und Chinesisch, „Passwort:“ also nicht. Ein Passwort, das in einem Satz erwähnt wird, der Name eines Kunden oder ein Projekt, von dem niemand wissen soll, sieht aus wie jedes andere Wort. Deshalb steht das Gespräch auf derselben Seite wie die Liste: Lesen Sie es, und ergänzen Sie, was übersehen wurde.

### Welche Sitzungsdateien kann es öffnen?

Die `.jsonl`-Dateien, die Claude Code und Codex schreiben, auch im älteren Aufbau von Codex, und eine einfache Liste von Nachrichten mit `role` und `content`, wie die meisten Chat-APIs sie verwenden. Einträge, die es nicht kennt, werden gezählt, bleiben in der JSONL-Kopie und werden durchsucht wie alles andere.

### Bereinigt es nur die Nachrichten?

Nein. Eine Sitzungsdatei enthält dieselbe Werkzeugausgabe oft zweimal, einmal in der Nachricht und einmal in einem Feld daneben, dazu Ihren Arbeitsordner und den Branch, auf dem Sie waren. Jede Zeichenfolge in jedem Eintrag wird durchsucht und ersetzt, ob das Gespräch sie zeigt oder nicht.

### Was geschieht mit Bildschirmfotos in der Sitzung?

Sie werden aus der JSONL-Kopie entfernt, solange Sie das Häkchen nicht herausnehmen, und nie in die Kopien als Markdown oder HTML geschrieben. Ein Bildschirmfoto kann alles zeigen, was auf Ihrem Bildschirm war, und diese Seite kann kein Bild lesen, um es zu prüfen. Verschlüsselte Blöcke mit Überlegungen des Modells werden aus demselben Grund entfernt.

### Warum Platzhalter und keine schwarzen Balken?

Weil das Gespräch weiterhin verständlich sein muss. Dieselbe Adresse ist jedes Mal `[EMAIL_1]`, und eine zweite ist `[EMAIL_2]`. Wer es liest, kann also zwei Personen auseinanderhalten, ohne zu wissen, wer sie sind.

### Ich habe darin einen echten Schlüssel gefunden. Reicht es, ihn zu entfernen?

Nein. Ändern Sie ihn bei der Stelle, die ihn ausgegeben hat. Er wurde mit dem Rest des Gesprächs an einen Modellanbieter geschickt und steht noch in der Originaldatei auf Ihrem Datenträger und in jeder Sicherung davon. Eine bereinigte Kopie verhindert nur, dass er sich weiter verbreitet.

### Ist das kostenlos, und brauche ich ein Konto?

Es ist kostenlos, und es gibt kein Konto, keine Anmeldung und keine Testphase. Die Seite trägt Werbung, und die bezahlt sie; die Werbung bekommt nichts über Ihre Sitzung.

## So lässt sich das Datenschutzversprechen nachprüfen

- **Die Verarbeitung findet in diesem Browser statt.** Dieses Werkzeug verarbeitet Eingaben und Ergebnisse im Browser. Sein Verarbeitungscode lädt sie nicht zur Verarbeitung hoch. Content-Security-Policy begrenzt Ressourcen und Verbindungsziele; erlaubte Hosts können jedoch Anfragen empfangen. Die Richtlinie prüft keine Nutzdaten und beweist allein keine ausbleibende Übertragung. Vergleichen Sie Quelltext und konkrete Anfragen oder führen Sie die lokale Operation ohne Verbindung aus.
- **Ein Mitschnitt wird als Text gezeigt, nie als Seite.** Was ein Agent gelesen hat, kam von Websites und aus dem Code anderer Leute, und manches davon ist vielleicht so geschrieben, dass es beim Anzeigen etwas tut. Alles in einer Sitzung kommt als bloße Zeichen auf diese Seite. Kein Link darin ist aktiv, kein Bild darin wird geladen, und kein HTML darin wird zu HTML.
- **Die gespeicherte Kopie wird durchsucht, bevor Sie sie bekommen.** Nach dem Ersetzen wird der fertige Text noch einmal nach jedem Wert durchsucht, den Sie ausgewählt haben. Steht einer noch darin, sagt die Seite, welcher, und speichert nichts.
- **Was Google lädt und was Google nicht bekommt.** Die Werbe- und Messskripte kommen von Google. Keinem davon wird ein Zeichen Ihrer Sitzung übergeben, eine Zahl, wie viel gefunden wurde, oder der Name der Datei. Jede Zeile, die eine liest, kommt von dieser Domain selbst und steht im Repository.
- **Es funktioniert offline.** Trennen Sie die Netzverbindung, und das Werkzeug bleibt unverändert, weil darin nie ein Schritt über das Netz vorgesehen war. Einen einfacheren Beweis gibt es nicht.

**Prüfen Sie es selbst.** Nichts davon müssen Sie uns glauben. Ein Build-Skript erzeugt diese Seite aus den Vorlagen und der Konfiguration im Repository, und dieses Skript können Sie lesen und selbst ausführen. Das Ergebnis liegt im Branch `dist`. Vergleichen Sie also, was ausgeliefert wird, mit dem, was ein Build der Quellen hervorbringt: https://github.com/A-Box-of-Tools/website

Zuerst lesenswert sind `config/site.toml` für die Content-Security-Policy und `src/redact.js` dafür, wie jede Zeichenfolge jeder Zeile durchsucht wird, sowie `src/shared/sensitive-text.js` für die Muster selbst.
