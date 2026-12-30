# So prüfen Sie, ob ein Bild mit KI gemacht wurde

Manchmal sagt es Ihnen die Datei. Manche KI-Generatoren signieren ihre Bilder und schreiben ins Protokoll, dass eine KI sie erzeugt hat, und das lässt sich in ein paar Sekunden prüfen. Sagt die Datei nichts, kann es Ihnen kein Werkzeug mit Sicherheit sagen. Sie können aber trotzdem einiges darüber herausfinden, woher ein Bild kommt.

[Content-Credentials-Prüfer öffnen](https://abox.tools/de/content-credentials-pruefen/): Lesen Sie das signierte Protokoll, das manche Bilder mitführen: wer es signiert hat, ob KI im Spiel war und ob seitdem etwas geändert wurde. Ihr Bild bleibt auf Ihrem Gerät.

Zuletzt aktualisiert 28. Dezember 2026

## Die kurze Antwort

Besorgen Sie die Originaldatei, kein Bildschirmfoto. Öffnen Sie den [Content-Credentials-Prüfer](https://abox.tools/de/content-credentials-pruefen/), und legen Sie sie dort ab. Hat das Bild ein signiertes Protokoll, sehen Sie, wer es signiert hat, ob darin steht, dass KI verwendet wurde, und ob das Bild seitdem geändert wurde. Hat es keines, wissen Sie noch nichts, und der nächste Schritt ist herauszufinden, wo das Bild zuerst erschienen ist.

![Die Antwort für eine gezeichnete Landschaft: Das Bild ist unverändert, aber von jemand Unbekanntem signiert. Neben der Frage, ob es mit KI gemacht wurde, steht Ja, laut Protokoll hat eine KI dieses Bild erzeugt. Der Name des Unterzeichners ist als nicht bestätigt gekennzeichnet.](https://abox.tools/screens/check-if-an-image-was-made-with-ai/answer.webp)

Das Beispiel auf der Seite. Laut seinem Protokoll hat eine KI es erzeugt, und die Seite fügt hinzu, dass der Unterzeichner nicht auf der offiziellen Liste steht. Das Bild und beide Unterzeichner sind erfunden.

## 1. Lesen, was die Datei sagt

Content Credentials sind ein Protokoll in der Datei, nach einem offenen Standard namens C2PA. Das Programm, das das Bild gemacht hat, schreibt hinein, was es getan hat, und signiert es. Drei Dinge entscheiden, was das Protokoll wert ist:

- **Passt die Signatur noch?** Wurde das Bild danach von einem Programm geändert, das nicht signiert, passt sie nicht mehr.
- **Steht der Unterzeichner auf der Vertrauensliste?** Wenn nicht, ist der Name nur eine Behauptung. Jeder kann ein Zertifikat mit einem beliebigen Namen erstellen.
- **Was steht darin über KI?** „Erzeugt“ und „für einen Teil verwendet“ sind verschiedene Antworten. Wer mit KI einen Laternenpfahl aus einem Urlaubsfoto entfernt, macht daraus kein erfundenes Bild.

Manche Dateien haben kein signiertes Protokoll, aber eine unsignierte Notiz oder die Einstellungen des Generators, der sie gemacht hat. Das ist ein guter Hinweis. Ein Beweis ist es nicht, weil jeder das hineinschreiben kann.

## 2. Wenn nichts darin steht, hören Sie nicht dort auf

Keine Content Credentials heißt nicht: keine KI. Die meisten Bilder haben keine, Fotografien eingeschlossen. Und sie gehen leicht verloren: Ein Bildschirmfoto hat sie nie, und viele Chat-Apps und soziale Netzwerke erzeugen eine kleinere Kopie und lassen sie weg. Wenn man Ihnen eine Kopie geschickt hat, bitten Sie um die Originaldatei, und prüfen Sie diese.

## 3. Nach der ersten Kopie suchen

Woher ein Bild kommt, verrät Ihnen meist mehr als seine Pixel. Suchen Sie es mit einer umgekehrten Bildersuche, die das Bild allerdings an den Suchmaschinenbetreiber sendet. Achten Sie auf den ältesten Treffer und die größte Fassung. Wer hat es zuerst veröffentlicht, und steht dort, woher es stammt? Soll es ein Ereignis zeigen, gibt es dann andere Bilder davon, von anderen Leuten an anderen Stellen aufgenommen?

## 4. Genau hinsehen, sich aber nicht darauf verlassen

Schrift auf Schildern, die nicht ganz Schrift ist, eine Hand, die mit dem verschmilzt, was sie hält, eine Spiegelung, die nicht passt, zweimal dasselbe Gesicht in einer Menge: Das kann ein erzeugtes Bild verraten. Ein Bild ohne all das kann trotzdem erzeugt sein, und gute Generatoren machen jedes Jahr weniger solcher Fehler. Auch echte Fotos zeigen seltsame Hände, vor allem nach starker Komprimierung.

## Warum nicht einfach ein KI-Detektor?

Ein Detektor sieht sich das Bild an und nennt Ihnen einen Prozentwert. Der ist eine Vermutung aufgrund der Bilder, mit denen er trainiert wurde. Detektoren übersehen Bilder neuerer Generatoren, und sie halten echte Fotos für Fälschungen, umso häufiger, wenn diese verkleinert oder komprimiert wurden. Wenn jemand wegen der Antwort eine Stelle, eine Note oder den guten Ruf verlieren könnte, reicht ein Prozentwert nicht. Bei den meisten Detektoren müssen Sie das Bild außerdem hochladen.

## Wenn man Ihren eigenen Bildern glauben soll

Schalten Sie Content Credentials in Ihrer Kamera oder Ihrem Bearbeitungsprogramm ein, falls es sie dort gibt, und bewahren Sie die Originaldatei auf. Verschicken Sie diese Datei und kein Bildschirmfoto. Wenn Sie vor dem Veröffentlichen die [versteckten Angaben](https://abox.tools/de/ratgeber/exif-und-gps-daten-entfernen/) eines Fotos entfernen, können die Content Credentials mit verschwinden. Behalten Sie also eine Kopie, die sie noch hat.
