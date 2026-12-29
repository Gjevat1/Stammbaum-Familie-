// Übersetzungen: Deutsch | Shqip | English | Türkçe | Hrvatski
const LANGS = ["de", "sq", "en", "tr", "hr"];
const WORDS = `
Ortschronik & Stammbaum|Kronika e vendit & pema familjare|Village chronicle & family tree|Köy tarihi & soy ağacı|Mjesna kronika i obiteljsko stablo
Nur für freigeschaltete Verwandte.|Vetëm për të afërm të aprovuar.|For approved relatives only.|Yalnızca onaylı akrabalar için.|Samo za odobrene rođake.
Anmelden|Hyr|Sign in|Giriş yap|Prijava
Neu registrieren|Regjistrim i ri|Register|Yeni kayıt|Registracija
Noch kein Konto? Registrieren|Nuk keni llogari? Regjistrohuni|No account? Register|Hesabın yok mu? Kaydol|Nemate račun? Registrirajte se
Zurück zum Anmelden|Kthehu te hyrja|Back to sign in|Girişe dön|Natrag na prijavu
Konto erstellen|Krijo llogari|Create account|Hesap oluştur|Izradi račun
E-Mail|Email|Email|E-posta|E-mail
Passwort (mind. 6 Zeichen)|Fjalëkalimi (min. 6 shenja)|Password (min. 6 characters)|Şifre (en az 6 karakter)|Lozinka (najmanje 6 znakova)
Passwort wiederholen|Përsërit fjalëkalimin|Repeat password|Şifreyi tekrarla|Ponovite lozinku
Passwort anzeigen|Shfaq fjalëkalimin|Show password|Şifreyi göster|Prikaži lozinku
Vor- und Nachname|Emri dhe mbiemri|First and last name|Ad ve soyad|Ime i prezime
Vor- und Nachname*|Emri dhe mbiemri*|Full name*|Ad ve soyad*|Ime i prezime*
Land|Shteti|Country|Ülke|Država
Stadt|Qyteti|City|Şehir|Grad
Ortschaft|Fshati / Vendi|Village|Köy / Mahalle|Mjesto
Sprache|Gjuha|Language|Dil|Jezik
Abmelden|Dil|Sign out|Çıkış|Odjava
+ Person|+ Person|+ Person|+ Kişi|+ Osoba
Zentrieren|Qendro|Center|Ortala|Centriraj
Alle Zeiträume (300 J.)|Të gjitha periudhat (300 v.)|All periods (300 yrs)|Tüm dönemler (300 yıl)|Sva razdoblja (300 g.)
Datenschutz: AUS|Privatësia: JO|Privacy: OFF|Gizlilik: KAPALI|Privatnost: ISKLJ.
Datenschutz: AN|Privatësia: PO|Privacy: ON|Gizlilik: AÇIK|Privatnost: UKLJ.
Suche: Name, Hausname, Hof, Jahr...|Kërko: emri, viti...|Search: name, house, year...|Ara: ad, yıl...|Traži: ime, godina...
Details|Detaje|Details|Ayrıntılar|Detalji
Stämme / Höfe|Fiset|Clans|Soylar|Rodovi
Einreichungen (|Propozime (|Submissions (|Öneriler (|Prijedlozi (
Mitglieder|Anëtarët|Members|Üyeler|Članovi
Person erfassen|Shto person|Add person|Kişi ekle|Dodaj osobu
Person bearbeiten|Ndrysho personin|Edit person|Kişiyi düzenle|Uredi osobu
Hausname / Vulgo / Hof|Llagapi i shtëpisë|House name|Lakap / Hane adı|Kućni nadimak
Geburtsjahr|Viti i lindjes|Birth year|Doğum yılı|Godina rođenja
Sterbejahr|Viti i vdekjes|Death year|Ölüm yılı|Godina smrti
Genaues Geburtsdatum (wenn bekannt)|Data e saktë e lindjes (nëse dihet)|Exact birth date (if known)|Tam doğum tarihi (biliniyorsa)|Točan datum rođenja (ako je poznat)
Stamm / Linie|Fisi / Linja|Clan / line|Soy / kol|Rod / loza
Vater (ID oder Auswahl)|Babai|Father|Baba|Otac
Mutter (Auswahl)|Nëna|Mother|Anne|Majka
Ehepartner (Auswahl)|Bashkëshorti/ja|Spouse|Eş|Supružnik
— Keine Auswahl —|— Asgjë —|— None —|— Seçilmedi —|— Bez odabira —
Foto|Foto|Photo|Fotoğraf|Fotografija
Vorhandenes Foto entfernen|Hiq foton|Remove photo|Fotoğrafı kaldır|Ukloni fotografiju
Notizen / Chronik|Shënime|Notes|Notlar|Bilješke
Lebende Person (im Datenschutz-Modus anonymisieren)|Person i gjallë (fshih në modin privat)|Living person (hide in privacy mode)|Yaşayan kişi (gizlilik modunda gizle)|Živa osoba (sakrij u privatnom načinu)
Abbrechen|Anulo|Cancel|İptal|Odustani
Speichern|Ruaj|Save|Kaydet|Spremi
Geboren:|Lindur:|Born:|Doğum:|Rođen:
Lebensdaten:|Jeta:|Lifetime:|Yaşam:|Život:
Vater:|Babai:|Father:|Baba:|Otac:
Mutter:|Nëna:|Mother:|Anne:|Majka:
Partner:|Partneri:|Partner:|Eş:|Partner:
+ Vater|+ Babai|+ Father|+ Baba|+ Otac
+ Mutter|+ Nëna|+ Mother|+ Anne|+ Majka
+ Partner/in|+ Partneri|+ Partner|+ Eş|+ Partner
+ Kind (als Vater)|+ Fëmijë (si baba)|+ Child (as father)|+ Çocuk (baba olarak)|+ Dijete (kao otac)
+ Kind (als Mutter)|+ Fëmijë (si nënë)|+ Child (as mother)|+ Çocuk (anne olarak)|+ Dijete (kao majka)
Bearbeiten|Ndrysho|Edit|Düzenle|Uredi
Löschen|Fshi|Delete|Sil|Izbriši
Meinen Eintrag korrigieren|Korrigjo shënimin tim|Correct my entry|Kaydımı düzelt|Ispravi moj unos
Freischalten|Aprovo|Approve|Onayla|Odobri
Sperren|Blloko|Block|Engelle|Blokiraj
Administrator|Administratori|Administrator|Yönetici|Administrator
Gesendet. Der Eintrag erscheint im Baum, sobald der Administrator ihn freigibt.|U dërgua. Shfaqet pasi ta aprovojë administratori.|Sent. It appears once the administrator approves it.|Gönderildi. Yönetici onaylayınca görünecek.|Poslano. Prikazat će se kad ga administrator odobri.
E-Mail oder Passwort stimmt nicht, oder es gibt noch kein Konto.|Email ose fjalëkalim i gabuar, ose nuk ka llogari.|Wrong email or password, or no account yet.|E-posta veya şifre yanlış ya da hesap yok.|Pogrešan e-mail ili lozinka, ili račun ne postoji.
Die beiden Passwörter sind nicht gleich.|Fjalëkalimet nuk përputhen.|The passwords do not match.|Şifreler aynı değil.|Lozinke se ne podudaraju.
Bitte warten …|Ju lutem prisni …|Please wait …|Lütfen bekleyin …|Pričekajte …
Angemeldet. Der Administrator muss dich noch freischalten, lade dann die Seite neu.|Administratori duhet t'ju aprovojë, pastaj rifreskoni faqen.|The administrator still has to approve you, then reload.|Yöneticinin onayı gerekiyor, sonra sayfayı yenileyin.|Administrator vas još mora odobriti, zatim osvježite stranicu.
Kinder:|Fëmijët:|Children:|Çocuklar:|Djeca:
Geschwister:|Vëllezër/motra:|Siblings:|Kardeşler:|Braća i sestre:
+ Bruder/Schwester|+ Vëlla/Motër|+ Sibling|+ Kardeş|+ Brat/Sestra
Geschlecht|Gjinia|Gender|Cinsiyet|Spol
männlich|mashkull|male|erkek|muško
weiblich|femër|female|kadın|žensko
Vater|Babai|Father|Baba|Otac
Mutter|Nëna|Mother|Anne|Majka
Sohn|Djali|Son|Oğul|Sin
Tochter|Vajza|Daughter|Kız|Kći
Kind|Fëmija|Child|Çocuk|Dijete
Bruder|Vëllai|Brother|Erkek kardeş|Brat
Schwester|Motra|Sister|Kız kardeş|Sestra
Bruder/Schwester|Vëlla/Motër|Sibling|Kardeş|Brat/Sestra
Partner/in|Partneri|Partner|Eş|Partner
Großvater|Gjyshi|Grandfather|Dede|Djed
Großmutter|Gjyshja|Grandmother|Nine|Baka
Enkel|Nipi|Grandson|Torun|Unuk
Enkelin|Mbesa|Granddaughter|Torun|Unuka
Onkel|Axha/Daja|Uncle|Amca/Dayı|Stric/Ujak
Tante|Halla/Tezja|Aunt|Hala/Teyze|Teta
Neffe|Nipi|Nephew|Yeğen|Nećak
Nichte|Mbesa|Niece|Yeğen|Nećakinja
Cousin|Kushëriri|Cousin|Kuzen|Bratić
Cousine|Kushërira|Cousin|Kuzen|Sestrična
Brüder|Vëllezër|Brothers|Erkek kardeşler|Braća
Schwestern|Motra|Sisters|Kız kardeşler|Sestre
Partner|Partner|Partner|Eş|Partner
Geburtsort|Vendlindja|Place of birth|Doğum yeri|Mjesto rođenja
Geburtsort:|Vendlindja:|Place of birth:|Doğum yeri:|Mjesto rođenja:
Jetziger Wohnort|Vendbanimi aktual|Current residence|Şu anki ikamet|Sadašnje prebivalište
Wohnort:|Vendbanimi:|Residence:|İkamet:|Prebivalište:
Kommentare|Komente|Comments|Yorumlar|Komentari
Kommentar speichern|Ruaj komentin|Save comment|Yorumu kaydet|Spremi komentar
Geburtsdatum unbekannt? Schreib hier, was du darüber weißt.|Data e lindjes e panjohur? Shkruaj këtu çka di.|Birth date unknown? Write what you know.|Doğum tarihi bilinmiyor mu? Bildiklerinizi yazın.|Datum rođenja nepoznat? Napišite što znate.
Halbbruder|Gjysmëvëlla|Half-brother|Üvey erkek kardeş|Polubrat
Halbschwester|Gjysmëmotër|Half-sister|Üvey kız kardeş|Polusestra
Halbgeschwister|Gjysmëvëlla/motër|Half-sibling|Üvey kardeş|Polubrat/sestra
Alle Partner:|Të gjithë partnerët:|All partners:|Tüm eşler:|Svi partneri:
Davon Halbgeschwister:|Gjysmëvëllezër/motra:|Half-siblings:|Üvey kardeşler:|Polubraća i sestre:
+ Todesjahr eintragen|+ Shto vitin e vdekjes|+ Add death year|+ Ölüm yılı ekle|+ Dodaj godinu smrti
Todesjahr entfernen|Hiq vitin e vdekjes|Remove death year|Ölüm yılını kaldır|Ukloni godinu smrti
`.trim().split("\n").map(r => r.split("|"));

let lang = "de";
try { lang = localStorage.getItem("lang") || "de"; } catch {}
const tr = s => { const row = WORDS.find(w => w[0] === s); return row ? row[LANGS.indexOf(lang)] || s : s; };

function translate(root = document.body) {
  if (!root) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.currentNode; n; n = walk.nextNode()) {
    if (n.nodeType !== 3 || n.parentElement.closest("textarea,script,style,.person-card,h3,.nt")) continue;
    n.de ??= n.nodeValue;
    const key = n.de.trim();
    if (key) n.nodeValue = n.de.replace(key, () => tr(key));
  }
  root.querySelectorAll?.("input[placeholder]").forEach(i => {
    i.dataset.de ??= i.placeholder; i.placeholder = tr(i.dataset.de);
  });
}
function setLang(value) {
  lang = LANGS.includes(value) ? value : "de";
  try { localStorage.setItem("lang", lang); } catch {}
  document.documentElement.lang = lang;
  document.querySelectorAll(".langSelect").forEach(s => s.value = lang);
  translate();
}
const nativeAlert = window.alert.bind(window);
window.alert = text => nativeAlert(tr(String(text)));
new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n =>
  translate(n.nodeType === 3 ? n.parentElement : n)))).observe(document.body, { childList: true, subtree: true });
document.querySelectorAll(".langSelect").forEach(s => s.addEventListener("change", () => setLang(s.value)));
setLang(lang);
