# Text für KI schwärzen

Tauschen Sie Namen, Telefonnummern, E-Mail-Adressen und Kontonummern vor dem Einfügen gegen Platzhalter, und machen Sie daraus in der Antwort wieder die echten Wörter.

> Ersetzen Sie Namen, Telefonnummern, E-Mail-Adressen, Anschriften und Kontonummern durch Platzhalter wie [NAME_1], bevor Sie Text in ChatGPT, Claude oder DeepSeek einfügen, und holen Sie in der Antwort die echten Wörter zurück. Läuft im Browser, ohne Upload.

Dies ist ein interaktives Browser-Werkzeug unter https://abox.tools/de/text-fuer-ki-schwaerzen/. Dateien werden auf dem Gerät verarbeitet, auf dem dieser Browser läuft. Bewusstes Teilen und optionale Netzwerkfunktionen werden auf der Seite erklärt. Hier folgt die schriftliche Erklärung; zum Benutzen öffnen Sie die Adresse.

## Ihre Texte werden **in Ihrem Browser verarbeitet**. Kein Upload zur Verarbeitung.

Diese Seite soll verhindern, dass ein Name auf einem fremden Server landet. Es wäre ein schlechter Witz, wenn sie ihn dafür an unseren schickte. Ihr Text wird von JavaScript in diesem Tab durchsucht. Das Werkzeug hat keine Netzfunktion, dahinter steht kein Modell, und wenn Sie den Tab schließen, bleibt keine Kopie zurück.

- ✗ Kein Upload
- ✗ Kein Konto
- ✗ Kein Modell beteiligt
- ✓ Funktioniert offline
- ✓ Quelloffen

## So nutzen Sie ChatGPT, ohne die Angaben anderer preiszugeben

1. **Fügen Sie Ihren Text ein.** Eine E-Mail, eine Vertragsklausel, eine Supportanfrage, eine Zeile aus einer Tabelle. Oder legen Sie eine Textdatei ab.
2. **Prüfen Sie die Liste, und lesen Sie den bereinigten Text.** Zu Beginn wird alles Gefundene ersetzt. Entfernen Sie das Häkchen bei dem, was die KI wissen muss, und ergänzen Sie, was übersehen wurde: Tippen Sie es ein, oder markieren Sie es im bereinigten Text.
3. **Kopieren Sie ihn in die KI.** Eine Zeile am Ende bittet das Modell, die Platzhalter so zu lassen, wie sie sind. Lassen Sie diesen Tab offen.
4. **Fügen Sie die Antwort hier ein.** Aus den Platzhaltern werden wieder die echten Wörter, und jedes ist gekennzeichnet, damit Sie sehen, was wo eingesetzt wurde. Für eine zweite Frage ändern Sie den Text oben: Dieselbe Person behält denselben Platzhalter.

## Die ausführliche Fassung

[So fügen Sie Text in eine KI ein, ohne ihr die Namen zu geben](https://abox.tools/de/ratgeber/text-ohne-namen-in-chatgpt-einfuegen/): Wie Sie Namen, Telefon- und Kontonummern gegen Platzhalter tauschen, bevor Sie ChatGPT, Claude oder DeepSeek fragen, wie die echten Wörter in die Antwort zurückkommen und was Ihnen kein Werkzeug abnehmen kann.

## Auch im Werkzeugkasten

- [Zahlenentdecker](https://abox.tools/de/zahlen-veranschaulichen/): Tippen Sie eine beliebige Zahl ein und sehen Sie ihr beim Wachsen zu: ein Bücherstapel, ein Wasserguss, ein Sternenhimmel, ein Sandhaufen, ein sehr langes Zählen.
- [Vergrößerungsrechner](https://abox.tools/de/vergroesserung-berechnen/): Tippen Sie die Zahlen ein, die auf einem Teleskop, einem Fernglas, einem Mikroskop oder einer Lupe stehen, und sehen Sie maßstabsgetreu das Bild, das sie ergeben.
- [JSON-Formatierer](https://abox.tools/de/json-formatieren/): JSON, XML, HTML, CSS und YAML, formatiert oder umgewandelt. Nichts davon wird in den Server eines anderen eingefügt.
- [YAML-zu-JSON-Umwandler](https://abox.tools/de/yaml-in-json-umwandeln/): Beide Richtungen, und es sagt Ihnen, was jede davon kostet. Nichts davon wird in den Server eines anderen eingefügt.

## Fragen

### Wird mein Text irgendwohin geschickt?

Nein. Er wird von JavaScript in diesem Tab durchsucht, und die Seite hat keinerlei Netzfunktion. Ihre `Content-Security-Policy` nennt jede Adresse, die sie kontaktieren darf, und keine davon gehört zu dieser Website. Trennen Sie die Internetverbindung, und es funktioniert weiterhin.

### Findet es jeden Namen?

Nein. Es sucht nach Mustern, und an den Buchstaben eines Namens ist nicht zu erkennen, dass er einer ist. Es findet einen Namen nach einem Titel, einer Anrede, einer Grußformel oder einer Beschriftung wie `Name:`, im Chinesischen nach Wörtern wie 姓名 oder vor 先生. Diese Anreden und Stichwörter kennt es nur auf Englisch und Chinesisch: „Herr Müller“, ein Passwort hinter „Passwort:“, eine Anschrift wie „Musterstraße 12“ und eine Telefonnummer ohne Ländervorwahl übersieht es, ebenso deutsche Ausweisnummern. Ein Name mitten im Satz wird meist übersehen. Zahlen mit fester Form wie Karten, Bankverbindungen, Ausweisnummern und E-Mail-Adressen werden weitaus zuverlässiger gefunden. Lesen Sie den bereinigten Text, bevor Sie ihn kopieren.

### Warum Platzhalter und nicht einfach Lücken?

Weil das Modell wissen muss, wer wer ist. Erwähnt ein Brief eine Mieterin und einen Vermieter, machen zwei Lücken daraus eine Person, während `[NAME_1]` und `[NAME_2]` die beiden auseinanderhalten. Erst die Platzhalter erlauben es auch, die Antwort zurückzuverwandeln.

### Was, wenn die KI einen Platzhalter verändert?

Modelle verbiegen sie durchaus ein wenig. Diese Seite erkennt einen Platzhalter auch ohne seine Klammern, mit chinesischen Klammern, in Kleinbuchstaben oder mit einem Backslash vor dem Unterstrich. Steht in der Antwort ein Platzhalter, der nie vergeben wurde, sagt die Seite das und lässt ihn stehen.

### Kann ich eine zweite Frage zu denselben Personen stellen?

Ja. Ändern Sie den Text in Schritt 1. Ein Wert, der einmal kopiert wurde, behält seinen Platzhalter, bis Sie den Tab schließen oder auf „Neu anfangen“ drücken, und er wird im neuen Text gefunden, wo immer er steht.

### Was, wenn ich den Tab schließe, bevor die Antwort kommt?

Dann sind die Platzhalter weg, es sei denn, Sie haben sie gespeichert. Unter der Antwort gibt es eine Schaltfläche, die sie in eine Datei schreibt, und eine zweite, die diese Datei wieder öffnet. Die Datei enthält alles, was Sie herausgenommen haben. Behandeln Sie sie also wie das Original.

### Ist der Text danach anonym?

Nicht unbedingt. „Der Bürgermeister einer Kleinstadt, der im Mai zurücktrat“ ist eine einzige Person, ohne dass ein Name im Satz steht. Diese Seite nimmt Angaben heraus. Ob das Übrige noch auf jemanden deutet, müssen Sie beurteilen, und wo eine Richtlinie oder ein Gesetz gilt, die Person, die dafür zuständig ist.

### Ist das kostenlos, und brauche ich ein Konto?

Es ist kostenlos, und es gibt kein Konto, keine Anmeldung und keine Testphase. Die Seite trägt Werbung, und die bezahlt sie; die Werbung bekommt nichts über Ihren Text.

## So lässt sich das Datenschutzversprechen nachprüfen

- **Die Verarbeitung findet in diesem Browser statt.** Dieses Werkzeug verarbeitet Eingaben und Ergebnisse im Browser. Sein Verarbeitungscode lädt sie nicht zur Verarbeitung hoch. Content-Security-Policy begrenzt Ressourcen und Verbindungsziele; erlaubte Hosts können jedoch Anfragen empfangen. Die Richtlinie prüft keine Nutzdaten und beweist allein keine ausbleibende Übertragung. Vergleichen Sie Quelltext und konkrete Anfragen oder führen Sie die lokale Operation ohne Verbindung aus.
- **Die Liste, wer wer ist, verlässt den Tab nie.** Welcher Platzhalter für welche Person steht, wird im Arbeitsspeicher gehalten, und mit dem Schließen des Tabs ist es vergessen. Aufgeschrieben wird es nur, wenn Sie auf „Platzhalter speichern“ drücken, und dann nur in eine Datei auf Ihrem eigenen Datenträger.
- **Was Sie anderswo einfügen, unterliegt den Regeln dort.** Diese Seite nimmt die Angaben heraus. Was der KI-Dienst mit dem übrigen Text macht, ist eine Sache zwischen Ihnen und diesem Dienst, und eine Geschichte kann jemanden erkennbar machen, auch wenn jeder Name daraus entfernt ist.
- **Was Google lädt und was Google nicht bekommt.** Die Werbe- und Messskripte kommen von Google. Keinem davon wird ein Zeichen Ihres Textes übergeben oder eine Zahl, wie viel gefunden wurde. Jede Zeile, die ihn liest, kommt von dieser Domain selbst und steht im Repository.
- **Es funktioniert offline.** Trennen Sie die Netzverbindung, und das Werkzeug bleibt unverändert, weil darin nie ein Schritt über das Netz vorgesehen war. Einen einfacheren Beweis gibt es nicht.

**Prüfen Sie es selbst.** Nichts davon müssen Sie uns glauben. Ein Build-Skript erzeugt diese Seite aus den Vorlagen und der Konfiguration im Repository, und dieses Skript können Sie lesen und selbst ausführen. Das Ergebnis liegt im Branch `dist`. Vergleichen Sie also, was ausgeliefert wird, mit dem, was ein Build der Quellen hervorbringt: https://github.com/A-Box-of-Tools/website

Zuerst lesenswert sind `config/site.toml` für die Content-Security-Policy und `src/labels.js` dafür, wie ein Platzhalter vergeben wird und wie die Antwort ihre Wörter zurückbekommt, sowie `src/shared/sensitive-text.js` für die Muster selbst.
