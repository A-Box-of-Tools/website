# So teilen Sie eine KI-Coding-Sitzung, ohne Ihre Geheimnisse zu teilen

Jemand hat Sie um den Mitschnitt einer Sitzung mit einem Coding-Agenten gebeten. Die Datei liegt auf Ihrem Datenträger, sie ist schnell verschickt, und sie enthält einiges mehr als das Gespräch. Hier steht, was darin ist, wie Sie eine bereinigte Kopie bekommen und was eine bereinigte Kopie nicht behebt.

[KI-Sitzungs-Betrachter & -Schwärzer öffnen](https://abox.tools/de/ki-sitzung-anzeigen/): Öffnen Sie eine Sitzungsdatei, lesen Sie sie als Gespräch, und speichern Sie eine Kopie ohne die Schlüssel, Passwörter und Namen darin.

Zuletzt aktualisiert 28. Dezember 2026

## Die kurze Antwort

Öffnen Sie die Datei im [KI-Sitzungs-Betrachter](https://abox.tools/de/ki-sitzung-anzeigen/), gehen Sie die Liste der Funde durch, lesen Sie das Gespräch auf das hin, was das Werkzeug nicht wissen konnte, und speichern Sie die Kopie. Verschicken Sie die Kopie. War ein echter Schlüssel darin, ändern Sie auch diesen Schlüssel.

## Die Datei finden

Claude Code schreibt eine Datei pro Sitzung unter `~/.claude/projects/`, in einen Ordner, der nach dem Ordner benannt ist, in dem Sie gearbeitet haben, mit Bindestrichen statt der Schrägstriche. Codex schreibt sie unter `~/.codex/sessions/`, sortiert nach Jahren, Monaten und Tagen. Beide sind `.jsonl`: ein Eintrag pro Zeile, der im Lauf der Sitzung angehängt wird. Die neueste Datei ist meist die, die Sie wollen.

Die Ordner beginnen mit einem Punkt, ein Dateidialog zeigt sie also womöglich nicht. Tippen Sie den Pfad in das Namensfeld des Dialogs, oder drücken Sie auf einem Mac `Cmd`+`Shift`+`.`, um versteckte Ordner anzuzeigen.

## Was außer dem Gespräch darin steht

- **Jede Datei, die der Agent gelesen hat**, vollständig, auf dem Stand, in dem er sie las. Hat er in `.env` nachgesehen, wie etwas eingerichtet ist, steht der Inhalt von `.env` in der Sitzung.
- **Die Ausgabe jedes Befehls**, auch derer, bei denen Sie nicht zugesehen haben. Ausgaben von Umgebungsvariablen, Datenbankzeilen und Stacktraces mit einer Adresse darin landen alle hier.
- **Ihre Ordner.** Ein Pfad wie `/Users/your.name/clients/their-name/` sagt auf fast jeder Zeile, wer Sie sind und für wen Sie arbeiten.
- **Zweite Kopien.** Die Ausgabe eines Werkzeugs wird oft zweimal festgehalten, einmal als Nachricht und einmal in einem Feld daneben. Wer von Hand in einem Texteditor aufräumt, findet meist nur die erste.
- **Bilder.** Ein Bildschirmfoto, das Sie eingefügt haben, ist in der Datei gespeichert und zeigt, was immer auf dem Bildschirm war.

## Die Liste durchgehen

![Die Liste der Funde in der Beispielsitzung, gruppiert in API-Schlüssel, Passwörter, E-Mail-Adressen, Telefonnummern, Namen und Kontonamen, jeweils mit einem Kästchen zum Ankreuzen und den Wörtern ringsum.](https://abox.tools/screens/share-an-ai-coding-session/found.webp)

Was die Beispielsitzung verrät. Eine Vermutung ist als solche gekennzeichnet und nicht für Sie ausgewählt.

Was sich sicher oder fast sicher erkennen lässt, ist von Anfang an ausgewählt: ein Schlüssel, der so beginnt, wie die Schlüssel seines Ausstellers beginnen, ein Wert neben dem Wort `password`, eine Kartennummer, deren Prüfziffer stimmt. Was nur wahrscheinlich ist, wird als Vermutung gekennzeichnet und Ihnen überlassen. Namen sind immer Vermutungen, denn an der Schreibweise eines Wortes ist nicht zu erkennen, dass jemand so heißt.

Wählen Sie einen Wert aus, wird er überall herausgenommen und nicht nur dort, wo er aufgefallen ist. Ein Datenbankpasswort, das in einer Einstellungsdatei gefunden wurde, ist auch aus der Fehlermeldung vierzig Zeilen später verschwunden.

## Was nur Sie finden können

Kein Muster weiß, dass der Name eines Projekts vertraulich ist, dass „die Filiale in Leeds“ einen Kunden erkennbar macht oder dass das Passwort in einem Satz ohne das Wort „Passwort“ stand. Lesen Sie das Gespräch einmal ganz durch. Wenn Ihnen etwas auffällt, markieren Sie es und drücken Sie auf „Markiertes herausnehmen“.

Schalten Sie dann „Mit den Ersetzungen zeigen“ ein, und überfliegen Sie es noch einmal mit den Augen der Person, die es bekommt. Was auf dem Bildschirm steht, wird auch in der Datei stehen.

![Das Beispielgespräch, in dem Platzhalter wie SECRET_1, EMAIL_1 und USER_1 stehen, wo der Schlüssel, die Adresse und der Kontoname waren.](https://abox.tools/screens/share-an-ai-coding-session/replaced.webp)

Derselbe Wert hat jedes Mal denselben Platzhalter, dem Gespräch lässt sich also weiterhin folgen.

## Welches Format Sie speichern sollten

Wählen Sie **JSONL**, wenn ein Programm es lesen wird: ein Fehlerbericht an die Leute, die den Agenten herstellen, oder ein eigenes Skript. Jeder Eintrag bleibt erhalten, und nur die Werte, die Sie ausgewählt haben, sind geändert. Wählen Sie **Markdown** für ein Issue oder ein Dokument und **eine Webseite** für jemanden, der es nur lesen will. Diese beiden enthalten nur, was die Seite gerade zeigt, eine lange Sitzung wird also ohne die Werkzeugaufrufe sehr viel kürzer.

## Wenn ein echter Schlüssel darin war

Ändern Sie ihn bei der Stelle, die ihn ausgegeben hat, ob Sie die Sitzung teilen oder nicht. Er wurde als Teil des Gesprächs bereits an die Firma geschickt, die das Modell betreibt, und er steht noch in der Originaldatei und in jeder Sicherung Ihres Benutzerordners. Ihn aus einer Kopie herauszunehmen verhindert, dass er sich weiter verbreitet. Erst ein neuer Schlüssel macht den alten wertlos.

## Warum nicht in einen Online-Betrachter einfügen

Weil die Datei, um die Sie sich sorgen, genau die ist, die Sie hochladen würden. Das Werkzeug hier ist eine Seite mit JavaScript, die die Datei auf Ihrem eigenen Gerät liest, und es funktioniert mit gezogenem Netzstecker. In [Ist es sicher, Text in ein Online-Tool einzufügen?](https://abox.tools/de/ratgeber/ist-das-einfuegen-in-online-tools-sicher/) steht, wie Sie eine solche Behauptung prüfen, statt sie zu glauben.
