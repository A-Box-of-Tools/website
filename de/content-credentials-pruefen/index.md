# Content-Credentials-Prüfer

Lesen Sie das signierte Protokoll, das manche Bilder mitführen: wer es signiert hat, ob KI im Spiel war und ob seitdem etwas geändert wurde. Ihr Bild bleibt auf Ihrem Gerät.

> Prüfen Sie die Content Credentials eines Bildes im Browser: wer es signiert hat, ob laut Protokoll eine KI es erzeugt hat und ob es seitdem geändert wurde. Vergleicht die Signatur mit der C2PA-Vertrauensliste. Kein Upload.

Dies ist ein interaktives Browser-Werkzeug unter https://abox.tools/de/content-credentials-pruefen/. Dateien werden auf dem Gerät verarbeitet, auf dem dieser Browser läuft. Bewusstes Teilen und optionale Netzwerkfunktionen werden auf der Seite erklärt. Hier folgt die schriftliche Erklärung; zum Benutzen öffnen Sie die Adresse.

## Ihre Bilder werden **in Ihrem Browser verarbeitet**. Kein Upload zur Verarbeitung.

Das Bild wird in diesem Tab gelesen und seine Signatur hier geprüft, von der eigenen Bibliothek des C2PA-Projekts. Die Liste der anerkannten Unterzeichner ist Teil der Seite, es wird also niemand nach Ihrem Bild gefragt. Die Bibliothek ist etwa 4,5 MB groß und wird nur geladen, wenn ein Bild Content Credentials zum Prüfen hat.

- ✗ Kein Upload
- ✗ Kein Raten
- ✗ Kein Konto
- ✓ Prüft die Signatur
- ✓ Quelloffen

## So prüfen Sie die Content Credentials eines Bildes

1. **Besorgen Sie die Originaldatei.** Bitten Sie um die Datei selbst, oder laden Sie sie dort herunter, wo sie zuerst veröffentlicht wurde. Ein Bildschirmfoto hat nie Content Credentials.
2. **Legen Sie sie auf der Seite ab.** JPEG, PNG, WebP, AVIF, HEIC, TIFF oder GIF.
3. **Lesen Sie die Antwort, dann, wer signiert hat.** Ein Protokoll ist so viel wert wie die Stelle, die es signiert hat. Die Seite sagt, ob sie auf der C2PA-Vertrauensliste steht.
4. **Verfolgen Sie die Geschichte.** Jedes Programm, das das Bild signiert hat, wird mit dem aufgeführt, was es nach eigener Angabe getan hat, das älteste zuerst.

## Die ausführliche Fassung

[So prüfen Sie, ob ein Bild mit KI gemacht wurde](https://abox.tools/de/ratgeber/ki-bild-erkennen/): Was Sie versuchen können, in welcher Reihenfolge, und was jede Antwort wert ist: Content Credentials, Notizen in der Datei, die Suche nach der ersten Kopie, und warum der Prozentwert eines KI-Detektors kein Beweis ist.

## Auch im Werkzeugkasten

- [DICOM-Viewer](https://abox.tools/de/dicom-viewer/): CT, MRT, Röntgen und Ultraschall, mit Fenster, Header und Messungen.
- [Bild zu ICO](https://abox.tools/de/favicon-erstellen/): Ein Bild hinein. Jede Größe, die ein Browser, Windows oder ein Mac verlangt, heraus.
- [Bild als Data-URI](https://abox.tools/de/bild-als-base64/): Das ganze Bild als eine Zeile Text. Direkt in CSS oder HTML einfügen.
- [SVG zu Bild](https://abox.tools/de/svg-in-png-umwandeln/): Nennen Sie die Größe. Ein Vektor hat keine eigene, die er verlieren könnte.

## Fragen

### Kann mir das sagen, ob ein Bild mit KI gemacht wurde?

Nur, wenn die Datei es sagt. Manche KI-Generatoren signieren ihre Bilder und schreiben ins Protokoll, dass eine KI sie erzeugt hat, und das liest diese Seite. Sagt die Datei nichts, weiß diese Seite es nicht, und das sagt sie Ihnen. Sie sieht sich nicht das Bild an und rät.

### Was sind Content Credentials?

Ein signiertes Protokoll in einer Datei, nach einem offenen Standard namens C2PA. Darin steht, welches Programm das Bild gemacht hat, was damit geschehen ist und wer es signiert hat. Wird das Bild danach geändert, passt die Signatur nicht mehr, und das lässt sich sehen.

### Warum zeigt mein KI-Bild keine Content Credentials?

Viele Generatoren fügen keine hinzu. Bei denen, die es tun, gehen sie leicht verloren: Ein Bildschirmfoto hat keine, und viele Websites und Chat-Apps erzeugen eine neue, kleinere Datei und lassen sie weg. Versuchen Sie es mit der Datei, wie Sie sie zuerst heruntergeladen haben.

### Was bedeutet es, dass der Unterzeichner nicht auf der Liste steht?

Das Bild wurde seit dem Signieren nicht verändert, aber niemand hat sich für den Unterzeichner verbürgt. Jeder kann ein Zertifikat mit einem beliebigen Namen erstellen. Es kann auch eine echte Firma sein, deren ältere Bilder signiert wurden, bevor es diese Liste gab.

### Lassen sich Content Credentials fälschen?

Das Protokoll lässt sich nicht ändern, ohne die Signatur zu brechen. Es lässt sich aber entfernen, und wer signiert, kann etwas Unwahres hineinschreiben. Jemand kann auch einen Bildschirm mit einer Kamera abfotografieren, die ihre Bilder signiert. Ein gültiges Protokoll sagt Ihnen, wer etwas behauptet. Ob Sie es glauben, entscheiden Sie.

### Findet es unsichtbare Wasserzeichen wie SynthID?

Nein. Die stecken im Bild selbst, und nur die Firma, die sie gemacht hat, kann nach ihnen suchen. Diese Seite liest das Protokoll, das neben dem Bild gespeichert ist.

### Findet es andere Anzeichen für KI?

Zwei, wenn es keine Content Credentials gibt: eine standardisierte Notiz, die sagt, dass KI verwendet wurde, und die Einstellungen, die Stable-Diffusion-Programme in einem PNG speichern. Beides ist nicht signiert, deshalb sagt die Seite „wahrscheinlich“.

### Wird mein Bild hochgeladen?

Nein. Es wird in diesem Tab gelesen und geprüft. Die Seite lädt ihr eigenes Prüfprogramm und die Vertrauensliste und sendet nichts. Deshalb fragt sie auch nicht nach, ob ein Zertifikat seitdem widerrufen wurde.

## So lässt sich das Datenschutzversprechen nachprüfen

- **Die Verarbeitung findet in diesem Browser statt.** Dieses Werkzeug verarbeitet Eingaben und Ergebnisse im Browser. Sein Verarbeitungscode lädt sie nicht zur Verarbeitung hoch. Content-Security-Policy begrenzt Ressourcen und Verbindungsziele; erlaubte Hosts können jedoch Anfragen empfangen. Die Richtlinie prüft keine Nutzdaten und beweist allein keine ausbleibende Übertragung. Vergleichen Sie Quelltext und konkrete Anfragen oder führen Sie die lokale Operation ohne Verbindung aus.
- **Niemand erfährt, welches Bild Sie geprüft haben.** Manche Protokolle liegen online, und ein Zertifikat lässt sich bei der Firma nachschlagen, die es ausgestellt hat. Beides würde jemandem verraten, dass Sie dieses Bild haben. Diese Seite tut keines von beidem, und sie sagt es, wenn dadurch etwas ungeprüft bleibt.
- **Was Google lädt und was Google nicht bekommt.** Die Werbe- und Messskripte kommen von Google. Keinem davon wird Ihr Bild übergeben, sein Name oder was in seinem Protokoll steht. Jede Zeile, die eines liest, kommt von dieser Domain selbst und steht im Repository.
- **Es funktioniert offline, nach der ersten Prüfung.** Das Prüfprogramm wird geladen, wenn zum ersten Mal ein Bild Content Credentials hat, und danach behält Ihr Browser es. Von da an können Sie die Verbindung trennen und weitere Bilder prüfen. Nach einer Aktualisierung dieser Seite wird es noch einmal geladen.

**Prüfen Sie es selbst.** Nichts davon müssen Sie uns glauben. Ein Build-Skript erzeugt diese Seite aus den Vorlagen und der Konfiguration im Repository, und dieses Skript können Sie lesen und selbst ausführen. Das Ergebnis liegt im Branch `dist`. Vergleichen Sie also, was ausgeliefert wird, mit dem, was ein Build der Quellen hervorbringt: https://github.com/A-Box-of-Tools/website

Zuerst lesenswert sind `config/site.toml` für die Content-Security-Policy, `src/verify.js` dafür, wie die Bibliothek geladen wird und was sie darf, und `src/story.js` dafür, wie aus ihrem Bericht die Antwort wird, die Sie lesen.
