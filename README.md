# Ortschronik & Stammbaum (v017)

Du bist Administrator. Verwandte registrieren sich über den Link, du schaltest sie frei.
Ihre Einträge erscheinen für alle, sobald du sie freigibst.

## Einrichtung
1. Auf supabase.com ein kostenloses Projekt anlegen (Region in der EU wählen).
2. SQL Editor: Inhalt von `setup.sql` einfügen und ausführen.
3. Authentication → Sign In / Providers → Email: **Confirm email** ausschalten.
4. Projekt-URL und anon/publishable Key in `config.js` eintragen.
5. ZIP entpacken, alle Dateien auf GitHub hochladen (Add file → Upload files), Settings → Pages → Branch `main`, Ordner `/ (root)`.
6. Link öffnen, selbst registrieren, dann die letzte Zeile aus `setup.sql` mit deiner E-Mail ausführen.
7. Seite neu laden und den Link verteilen.

## Gut zu wissen
- Alte Daten aus v001: dort "JSON Export", in v017 als Admin "JSON Import".
- Weil E-Mails nicht bestätigt werden: nur Personen freischalten, die du wirklich kennst.
- Passwort vergessen: noch keine Funktion in der App.
- Freie Supabase-Projekte werden bei längerer Inaktivität pausiert.
