import type { FaqSekcija } from "./faq-data";

export const FAQ_SEKCIJE_HR: FaqSekcija[] = [
  {
    id: "pocetnici",
    naslov: "Za početnike",
    pitanja: [
      {
        id: 42,
        pitanje: `Ne poznajem nikoga u Kolu, može li me itko uvesti?`,
        odgovor: `Može. Odaberi „Želim da me netko nazove“. Ostaviš mjesto, par riječi o sebi, kada si dostupan i broj telefona. Nazvat će te član Kola, najkasnije za sedam dana. Ako nakon razgovora procijeni da može odgovarati za tebe, uvodi te u Kolo i postaješ gost Kola. Razgovor ga na to ne obvezuje.

Poznanstvo često nastane i u samom Kolu: kad nekome nešto daš ili od njega primiš uživo, ta te osoba upozna i može te potvrditi. Potvrda je moguća i na daljinu, ako te onaj tko potvrđuje zaista poznaje.

Tko vidi tvoj broj, piše u odjeljku „Privatnost i izlazak“.`,
      },
      {
        id: 43,
        pitanje: `Je li zaista besplatno, moram li uplatiti ili donirati?`,
        odgovor: `Besplatno je. Nema pretplate, provizije ni plaćenih funkcija, a u Kolo te ne uvodi uplata nego čovjek.

Donacije još nisu počele, a kad počnu, bit će dobrovoljne i neće biti uvjet ni za što. POENI ti se upisuju i bez ijednog dinara: za prvi oglas, kad uđeš u Kolo ili nekoga uvedeš, a prepiše ti ih i onaj kome nešto daš.`,
      },
      {
        id: 44,
        pitanje: `Koji je moj prvi korak i kako dolazim do POENA?`,
        odgovor: `Prvi korak je prvi oglas: objavi ono što imaš ili znaš, i prije nego što uđeš u Kolo. Oglas mora imati naslov, opis, fotografiju, kategoriju i mjesto. Kad Fondacija odobri tvoj prvi oglas kojim nešto nudiš, upisuje ti se 1.000 POENA, jednom po računu.

Drugi korak je ulazak u Kolo. Tebi i onome tko te potvrdio ili uveo upisuje se po 1.000 POENA, čim ostvariš prvi doprinos, na primjer taj oglas.

Nakon toga POENE dobivaš kad nekome nešto daš ili napraviš, jer ti ih on prepiše, i kad nekoga uvedeš ili potvrdiš: po 1.000 POENA tebi i njemu, kad on ostvari prvi doprinos. Zadaci za zajednicu i programi podrške još nisu počeli.`,
      },
      {
        id: 45,
        pitanje: `Koliko mi vremena oduzima, moram li biti stalno aktivan?`,
        odgovor: `Ne moraš. Ne postoji minimum prijavljivanja, doprinosa ni razmjene koji bi morao ispuniti da bi zadržao račun.

Uključuješ se koliko želiš i kada želiš. Zadaci za zajednicu, razmjena na Pijaci i upis ZRNA mogućnosti su, a ne dužnosti. Nema minimalnog trajanja ni otkaznog roka.

Kad zastaneš, tvoj te zapis čeka. POEN ti ne istječe, ostaje u tvom zapisu dok ga ne prepišeš drugome ili dok ne zatvoriš račun.

Iz sustava izlaziš u svakom trenutku, iz postavki profila.`,
      },
      {
        id: 46,
        pitanje: `Što je nadimak, moram li otkriti pravo ime ili poslati osobnu iskaznicu?`,
        odgovor: `Nadimak je ime koje sam biraš i pod kojim te drugi vide. Bolje je da ne sadrži tvoje pravo ime: u maloj sredini nadimak, mjesto i ono što nudiš mogu otkriti tko si.

Pri registraciji tražimo samo nadimak, e-mail i lozinku. Ne tražimo JMBG, osobnu iskaznicu ni fotografiju, ni tada ni pri ulasku u Kolo: da si stvaran, potvrđuje čovjek koji te poznaje.

Ime i prezime traže se samo za pet stvari: gospodarstvo, javnu donaciju, zadrugu, prijavu pokroviteljstva i poziv telefonom. Drugima se prikazuju samo ako uključiš prikaz imena. Ime i broj telefona možeš sam pokazati ljudima u Kolu i to povući kad želiš. Bez njih gubiš samo lakši dogovor. E-mail adresa nikada nije javno vidljiva.`,
      },
      {
        id: 76,
        pitanje: `Kako prepoznati prijevaru, što KOLO nikad neće tražiti od mene?`,
        odgovor: `Ako netko traži nešto s ovog popisa, to nije Fondacija, to je netko tko se predstavlja kao Fondacija.

Nikad ne tražimo novac za pristup. Registracija i korištenje su besplatni. Donacija i pokroviteljstvo su dobrovoljni i uplaćuju se isključivo preko službenih kanala na ekolo.rs, nikad na privatni račun i nikad na temelju poruke koja te požuruje.

Nikad ne tražimo lozinku, PIN ni broj platne kartice. Nitko iz Fondacije neće od tebe zatražiti lozinku ni kod iz poruke. Lozinku upisuj samo na ekolo.rs, nikad na stranici do koje si došao preko poveznice iz poruke ili e-maila.

Za registraciju i za ulazak u Kolo ne tražimo dokumente. Ni JMBG, ni sliku osobne iskaznice ili putovnice. Ulazak u Kolo počiva na poznanstvu, a ne na ispravama.

POEN se ne unovčava. Ne mijenja se za dinare, ne preprodaje se i Fondacija ga ne otkupljuje. Svaka ponuda koja obećava zaradu, povrat novca ili pretvaranje POENA u dinare pokušaj je prijevare, tko god ti je poslao.

Na Pijaci prepiši POEN tek kad primiš robu ili uslugu. Ako te netko požuruje da prepišeš unaprijed, odustani od razmjene.

Ako naiđeš na bilo što od ovoga: ne dijeli podatke, ne klikaj na poveznicu i piši nam na kontakt@ekolo.rs.`,
      },
      {
        id: 82,
        pitanje: `Razmjenjujem s nekim tko još nije u Kolu, koliki je rizik?`,
        odgovor: `Rizik snosiš ti: ako prepišeš POENE, a ne dobiješ ono što je dogovoreno, prepis se ne poništava sam. Zato POENE prepiši tek kad primiš robu ili uslugu.

Što znače oznake. Člana Kola potvrdio je netko tko ga osobno poznaje. Gost Kola uveden je u Kolo, ali ga član Kola koji ga osobno poznaje još nije potvrdio. Za obojicu netko odgovara: onaj tko ih je potvrdio, odnosno uveo. Kandidat Kola još nije u Kolu i njegov oglas to pokazuje oznakom.

Ako razmjena propadne, sa svog profila možeš podnijeti prigovor Fondaciji, u roku od 30 dana od prepisa. Druga strana ima sedam dana da se očituje, pa Fondacija odlučuje, uz obrazloženje. Ako poništi prepis, vraća ti se cijeli iznos.

Najbolje je da se nađete uživo. Tako je rizik manji, a nastaje i poznanstvo iz kojeg može doći ulazak u Kolo.`,
      },
    ],
  },
  {
    id: "ukljucivanje",
    naslov: "Ulazak u Kolo",
    pitanja: [
      {
        id: 7,
        pitanje: `Kako ulazim u Kolo i što time dobivam?`,
        odgovor: `U Kolo te uvodi netko tko je već u njemu. Ako te potvrdi član Kola koji te osobno poznaje, postaješ član Kola. Ako te uvede član Kola nakon razgovora telefonom ili gost Kola koji te poznaje, postaješ gost Kola. U oba slučaja pokažeš ili izdiktiraš svoj kod. Dokumenti se ne traže.

Što možeš i prije ulaska: objavljuješ oglase, koliko želiš, odgovaraš onima koji ti se jave, prepisuješ i primaš POENE, uzimaš vaučere i sam pišeš oglašivačima, do tri nova razgovora dnevno. Dok nisi u Kolu, tvoj oglas nosi oznaku da još nisi u lancu poznanstava.

Što dobivaš ulaskom: kontakt telefon s oglasa, razgovor bez dnevnog ograničenja i pun pregled zapisa, s nadimcima. Tebi i onome tko te uveo upisuje se po 1.000 POENA, čim ostvariš prvi doprinos. Kad počnu, ulazak otvara i programe podrške, zadruge, nabave i ZRNO.

Gosta Kola kasnije potvrđuje član Kola koji ga osobno poznaje. Član Kola, za razliku od gosta, potvrđuje druge za članove.`,
      },
      {
        id: 125,
        pitanje: `Kako nekome poslati pozivnicu?`,
        odgovor: `Pozivnicu šalje svatko tko je u Kolu. U izborniku ili na Početnoj pritisni „Pozovi u Kolo“ i pošalji pozivnicu onako kako se inače čujete: Viberom, porukom, e-mailom. Kad ta osoba otvori račun i označi da te poznaje, pojavit će se na tvojoj stranici Poznanstva, a ti je tada uvodiš u Kolo. Šalji je samo ljudima koje osobno poznaješ, jer za svakoga koga uvedeš odgovaraš ti.`,
      },
      {
        id: 126,
        pitanje: `Dobio sam pozivnicu. Što dalje?`,
        odgovor: `Otvori račun preko poveznice iz pozivnice i označi da poznaješ osobu koja te poziva. Kad i ona označi isto, u Kolu si. Ako je ne poznaješ, pritisni „Ne poznajem ovu osobu“. U Kolo tada ulaziš tako da ostaviš broj, pa te nazove član Kola.`,
      },
      {
        id: 118,
        pitanje: `Koliko ljudi mogu potvrditi ili uvesti?`,
        odgovor: `Broj nije ograničen, ograničen je tempo: najviše pet potvrda u 24 sata. Broje se sve tvoje potvrde i uvođenja, i one s popisa povezanih. Svaka se prestaje brojiti 24 sata nakon što je dana, pa tek tada možeš sljedeću. Uz treću, četvrtu i petu stiže upozorenje. Sve ostalo radi kao i inače. Ako uvodiš više ljudi, rasporedi potvrde kroz nekoliko dana.`,
      },
      {
        id: 119,
        pitanje: `Što ako onaj tko me potvrdio ode ili se utvrdi da je potvrda lažna?`,
        odgovor: `Ako onaj tko te potvrdio ili uveo ugasi račun, tvoj položaj i POEN ostaju. Poništava ih samo utvrđena lažnost, a ona se cijeni po čovjeku i ne prenosi se na one koje je taj čovjek potvrdio.

Kome se poništi ulazak u Kolo, postaje kandidat Kola: račun ostaje, a u Kolo ga ponovno može uvesti ili potvrditi netko tko ga osobno poznaje. Kome se poništi samo potvrda, ostaje gost Kola.

Tko potvrdi ili uvede nekoga tko nije stvarna osoba, gubi tih 1.000 POENA, i kad ih je već potrošio, pa mu zapis ide u minus. Lažna potvrda teža je povreda Uvjeta korištenja i u pravilu povlači isključenje.`,
      },
      {
        id: 8,
        pitanje: `Živim izvan Srbije, mogu li sudjelovati?`,
        odgovor: `Možeš. Državljanstvo se ne pita, a dokumenti se ne traže. Gdje živiš, zna se po mjestu koje upišeš u račun.

Tko živi izvan Srbije otvara račun, objavljuje oglase, daje i prima, piše drugima i ulazi u Kolo kao i svi ostali: uvodi ga netko tko ga poznaje, a taj može biti bilo gdje. Tko živi u Bosni i Hercegovini može prijaviti i gospodarstvo.

Zasad im nisu otvoreni donacije, vaučeri, pokroviteljstvo, nabave, zadaci za zajednicu, zadruge i programi podrške.

Akti su doneseni na srpskom i ta je verzija mjerodavna; prijevodi su pomoć čitatelju.`,
      },
      {
        id: 9,
        pitanje: `Mogu li imati više računa ili više nadimaka?`,
        odgovor: `Ne. Pravilo je jedan čovjek, jedan račun, i to je uvjet korištenja. Tko otvori drugi račun, može biti isključen.

Drugi račun nema ni svrhe: u Kolo ga mora uvesti čovjek koji tvrdi da te poznaje i koji za netočnu tvrdnju odgovara.

Nadimak je jedan. Kako se mijenja, piše u pitanju „Mogu li promijeniti nadimak?“.`,
      },
      {
        id: 124,
        pitanje: `Mogu li djeca imati račun?`,
        odgovor: `Ne. Račun otvara samo punoljetna osoba: pri registraciji potvrđuješ da imaš najmanje 18 godina. Dob ne provjeravamo, ali račun za koji se utvrdi da ga je otvorila maloljetna osoba gasimo; to nije isključenje, pa se račun može ponovno otvoriti nakon osamnaestog rođendana.

Ono što je dječje (odjeću, knjige, igračke) nudi i traži roditelj, sa svog računa.`,
      },
      {
        id: 10,
        pitanje: `Mogu li promijeniti nadimak?`,
        odgovor: `Možeš, najviše jednom u trideset dana. Promjena vrijedi odmah: cijeli račun, s poviješću, drugi vide pod novim nadimkom, a stari se više ne vidi.

Nadimak smije sadržavati latinična slova, znamenke i znakove _ . - bez razmaka i bez slova č, ć, š, ž i đ. Ranije podijeljene poveznice na tvoj profil i dalje rade, a napušteni nadimak ne može uzeti nitko drugi.`,
      },
    ],
  },
  {
    id: "pijaca-donacije",
    naslov: "Pijaca",
    pitanja: [
      {
        id: 39,
        pitanje: `Je li razmjena na Pijaci prodaja?`,
        odgovor: `Razmjena je dogovor dviju strana: jedna daje robu ili uslugu, druga joj prepiše POEN onoliko koliko je oglašivač tražio.

Ako kroz Pijacu obavljaš djelatnost, tvoje porezne obveze iste su kao i izvan nje.`,
      },
      {
        id: 60,
        pitanje: `Kako odrediti iznos u oglasu?`,
        odgovor: `Iznos u POENIMA određuješ sam. Nitko ga ne propisuje i ne ograničava. Mnogi polaze od cijene koju to ionako ima u dinarima.

Traži se samo poštenje: točan opis, stvarna količina i svi uvjeti. Lažan ili obmanjujući opis nije dopušten. Isporuku, rok i dodatne uvjete dogovaraš s drugom stranom.`,
      },
      {
        id: 41,
        pitanje: `Je li moj oglas na Pijaci javno vidljiv?`,
        odgovor: `Da. Sadržaj oglasa (opis, iznos u POENIMA, lokacija i tvoj nadimak) vidljiv je svim posjetiteljima, uključujući neregistrirane, kako bi razmjena bila dostupna i lako se pronalazila. Dok nisi u Kolu, oglas nosi i vidljivu oznaku da oglašivač još nije u lancu poznanstava.

Što nije javno: tvoj kontakt telefon vide samo ljudi u Kolu. Pisati ti povodom oglasa može svatko tko ima račun, a tko još nije u Kolu do tri nova razgovora dnevno. Neregistriranima tvoj nadimak na oglasu ne vodi do profila, a korisnicima vodi samo do suženog profila, bez povijesti prepisa.`,
      },
      {
        id: 31,
        pitanje: `Tko odgovara ako razmjena ne uspije i kako se rješavaju sporovi?`,
        odgovor: `Za robu, isporuku i dogovor odgovarate vas dvoje; Fondacija nije strana u razmjeni. Zato prije razmjene dogovorite stanje robe, rok i što ako nešto ne valja.

Ako nešto pođe po zlu, najprije pokušajte riješiti među sobom. Ako se dogovorite da se nešto vrati, POENI se vraćaju novim prepisom u suprotnom smjeru. Zasad možeš zatražiti i dobrovoljno posredovanje Fondacije, koje ne obvezuje.

Sa svog profila možeš podnijeti prigovor Fondaciji, u roku od 30 dana od prepisa. To nije posredovanje nego odluka o zapisu: ako Fondacija poništi prepis, POENI ti se vraćaju u cijelosti. Spor koji ne riješite dogovorom rješava sud.`,
      },
    ],
  },
  {
    id: "poen-zrno",
    naslov: "POEN i ZRNO",
    pitanja: [
      {
        id: 1,
        pitanje: `Što je POEN i ima li vrijednost u dinarima?`,
        odgovor: `POEN je zapis o tome koliko si dao i koliko primio. Postoji samo u evidenciji Protokola i ne može se iznijeti iz sustava.

Vrijednost u dinarima nema. Iznos u oglasu određuješ sam, a većina ljudi pođe od cijene koju to ionako ima. Fondacija računa u dinarima samo kad upisuje POENE za donaciju ili pokroviteljstvo, po pravilu jedan dinar, jedan POEN. Obrnuto ne vrijedi: POEN se ne pretvara u dinare, a Fondacija ga ne otkupljuje i ne jamči mu vrijednost.`,
      },
      {
        id: 2,
        pitanje: `Mogu li unovčiti POEN ili ga prodati za novac?`,
        odgovor: `Ne. POEN ne možeš zamijeniti za dinare, stranu valutu ni bilo koje drugo sredstvo plaćanja. Fondacija ga ne otkupljuje i ne mijenja.

Ono što možeš: prepisati ga drugome za ono što ti je dao, robu, uslugu ili znanje (i na Pijaci), ili njime upisati ZRNO.

Prodaja POENA za novac zabranjena je Uvjetima korištenja i povlači suspenziju ili isključenje. Fondacija u takvim zamjenama ne posreduje i za njih ne odgovara, a svaki prepis ostaje trajno zabilježen u evidenciji.`,
      },
      {
        id: 3,
        pitanje: `Ističe li POEN?`,
        odgovor: `Ne. POEN ostaje u tvom zapisu dok ga ne prepišeš drugom korisniku ili dok ne obrišeš račun.

Rok trajanja nije isključen zauvijek: mehanizam „starenja“ POEN-a, koji bi poticao cirkulaciju umjesto gomilanja, bio bi suštinska izmjena sustava. O tome bi odlučivalo Gornje Kolo glasanjem. Fondacija to ne može uvesti sama.`,
      },
      {
        id: 4,
        pitanje: `Što je ZRNO i čemu služi?`,
        odgovor: `ZRNO je zapis u evidenciji Protokola, odvojen od POENA: jedan od ukupno 1.000.000, koji upisuješ POENOM po obračunskom koeficijentu. Aktivirano ZRNO daje glas u odlukama o pravilima sustava, a slobodno možeš otpisati, i tada ti se po koeficijentu upisuju POENI. Uključuje se kad ukupni zapisani doprinos dosegne 1.000.000 POENA.

ZRNO upisuje tko je u Kolu. Član Kola upisom postaje čuvar Kola. Gost Kola može ga upisati, ali ostaje gost i ne aktivira ga dok ga ne potvrdi član Kola.

Glas daje samo aktivno ZRNO. Glasova imaš koliko je kvadratni korijen tvojih aktivnih ZRNA: tko ima sto puta više ZRNA, ima deset puta više glasova. Tako nitko ne može preuzeti odlučivanje gomilanjem. Glas možeš prepustiti samo drugom čuvaru Kola.

Otpis ne vraća isti broj POENA, i to ti kažemo otvoreno: koeficijent se do tada mogao promijeniti, u oba smjera. Tvoj vlastiti upis i otpis ga ne pomiču. Zato ZRNO ne upisuješ da bi dobio više POENA, nego zato što želiš glas u odlukama.

ZRNO se ne prepisuje drugome, ne nasljeđuje se i nitko ti po njemu ništa ne isplaćuje.`,
      },
      {
        id: 40,
        pitanje: `Je li ovo neka piramida ili kripto?`,
        odgovor: `Nije ni jedno ni drugo.

Zašto nije piramida. Piramidalna shema radi tako da pridošlice plaćaju kako bi raniji zaradili. Ovdje se ulaz ne plaća, POEN se ne pretvara u dinare i ne postoji razina ispod tebe: ništa ne teče prema gore. Kad nekoga potvrdiš ili uvedeš u Kolo, upiše se po 1.000 POENA i tebi i njemu, jednokratno i jednako za oboje. Od svega što ta osoba kasnije radi ti nemaš ništa; provizije od tuđih doprinosa nema.

Zašto nije kripto. Kriptovaluta postoji na blockchain mreži, ima tržišnu cijenu i kupuje se i prodaje na burzi. POEN je zapis u evidenciji koju vodi Fondacija, a ne token na burzi. Fondacija ga ne prodaje, a u dinare se ne pretvara.

Odakle POEN dolazi. Nitko ne može sam sebi upisati POEN. Nastaje jedino tako da ga Protokol upiše po unaprijed zapisanom pravilu, i svaki upisani POEN ima isto takav minus u evidenciji Protokola. Zato je količina POENA u optjecaju uvijek točno jednaka zbroju zabilježenih doprinosa. Ništa ne nastaje ni iz čega.

POEN je zapis o tome koliko si dao i koliko primio, bliži knjigovodstvenoj stavci nego novcu. Vrijednost je u ljudima koji pomažu jedni drugima, a ne u špekulaciji.`,
        link: { href: "/pravna-pozicija", label: "Temelji KOLA" },
      },
      {
        id: 51,
        pitanje: `Što ako sustav propadne ili Fondacija prestane s radom, gubim li sve?`,
        odgovor: `Da budemo otvoreni: ako sustav jednoga dana stane, tvoj zapis prestaje vrijediti kao mogućnost razmjene. To jest gubitak. Ali nije novčani gubitak, i evo zašto.

Fondacija ti nije dužna novac, ni dok sustav radi ni ako prestane, jer se POEN ne pretvara u dinare.

Ono što si već razmijenio ostaje tvoje. Sve što je prešlo iz ruke u ruku dogodilo se stvarno i to nitko ne poništava. Isto vrijedi i za ljude koje si upoznao.

Fondacijom se nitko ne može okoristiti. Prema Statutu, u slučaju prestanka rada preostala imovina ne pripada osnivačima ni bilo kome privatno, nego se predaje drugoj fondaciji, zadužbini ili udruzi s istim ili sličnim ciljevima, s prednošću za one koji rade u duhu solidarne ekonomije. Nitko se ne može obogatiti gašenjem sustava.

Sustav može nastaviti i bez nas. Kod na kojem KOLO radi javan je i objavljen na GitHubu, svatko ga može uzeti, pokrenuti i nastaviti. Softver je pod licencijom AGPL-3.0, a sadržaj pod CC BY-SA. Ako konkretna organizacija nestane, alat i znanje ostaju. Zajedničko dobro ne prestaje gašenjem jedne organizacije.`,
      },
      {
        id: 54,
        pitanje: `Osnivački kanal upisuje do 2.400.000 POENA „osnivačima“, nije li to vrh koji sebi upiše novac?`,
        odgovor: `Ne. Osnivački kanal bilježi u POENIMA rad obavljen prije nego što je platforma postojala: projektiranje sustava, pisanje pravila, pravnu i organizacijsku pripremu, kao i troškove koje su osnivači snosili osobno. Tada ga nije bilo gdje zabilježiti, pa se bilježi naknadno. Troškovi im se ne vraćaju: nisu dobili natrag ni dinar, nego zapis u istoj evidenciji kao i svi drugi.

Osnivača je pet i taj se krug ne može proširiti.

Upis ide postupno: jedan korak od 24.000 POENA upisuje se tek kad ukupan broj POENA u sustavu poraste za sljedećih 100.000. Kad kanal dosegne 2.400.000, trajno se zatvara, a udio osnivača odatle samo pada.

Veći zapis ne daje razmjerno veću moć, jer se u Gornjem Kolu glasuje po kvadratnom korijenu.

Ukupni upisani iznos, broj koraka i preostalo do granice stoje na stranici „Osnivački doprinos“. Udjele po osnivaču, uz nadimke, vide ljudi u Kolu.`,
      },
    ],
  },
  {
    id: "podrzi",
    naslov: "Podrži KOLO",
    uvod: "Pokroviteljstvo u dobrima radi; pokroviteljstvo u novcu još nije počelo.",
    pitanja: [
      {
        id: 24,
        pitanje: `Što su pokrovitelji i koja je razlika u odnosu na donaciju?`,
        odgovor: `Pokrovitelji su tvrtke, obrtnici, udruge i nositelji registriranih poljoprivrednih gospodarstava koji podržavaju rad Fondacije. Zasad dobrima; pokroviteljstvo u novcu još nije počelo.

Pokrovitelj nema račun. POENI se upisuju onome tko je pokrovitelja upisao i podnio prijavu, a taj mora biti u Kolu. Za svaki dinar vrijednosti dobara upisuje se jedan POEN; iznimka je hrana, kod koje koeficijent ovisi o načinu proizvodnje. Najmanja prijava je 10.000 dinara.

Svi pokrovitelji javno su prikazani na stranici „Pokrovitelji“. Poreze i knjiženje pokrovitelj vodi sam, a s platforme preuzima potvrdu o predaji.`,
      },
    ],
  },
  {
    id: "gazdinstva",
    naslov: "Gospodarstva",
    pitanja: [
      {
        id: 103,
        pitanje: `Što je gospodarstvo u KOLO sustavu i zašto je važno?`,
        odgovor: `Najvažnije što se u zajednici razmjenjuje jest hrana. Svaki kilogram krumpira, litra mlijeka ili staklenka meda uzeti od domaćeg proizvođača ostaju među nama, zajedno s radom koji je u njih uložen i povjerenjem između onoga tko proizvodi i onoga tko jede.

Gospodarstvo je kućanstvo koje proizvodi hranu ili poljoprivredne proizvode i nudi ih na Pijaci. Gospodarstvo nije korisnik sustava i nema svoj zapis u Protokolu: njegovi članovi sudjeluju svaki sa svog računa, a doprinos gospodarstva upisuje se u osobni zapis svakog člana.

Odobrena gospodarstva prikazana su na karti domaćih proizvođača, pa svatko može vidjeti tko u njegovu mjestu ili okolici proizvodi hranu i što nudi.`,
        link: { href: "/gazdinstva", label: "Karta domaćih proizvođača" },
      },
      {
        id: 104,
        pitanje: `Moram li biti upisan u Upisnik poljoprivrednih gospodarstava?`,
        odgovor: `Ne. Ako imaš vrt, voćnjak, kokoši, košnice ili izrađuješ domaću hranu i nudiš je drugima, gospodarstvo možeš prijaviti i kad nije upisano u upisnik. Uvjeti su isti za upisano i neupisano gospodarstvo.

Ako je upisano, u prijavu upisuješ broj poljoprivrednog gospodarstva (BPG). Izvadak iz upisnika ne prilaže se, a BPG se drugima ne prikazuje.`,
      },
      {
        id: 105,
        pitanje: `Kako se prijavljuje gospodarstvo i koliko košta?`,
        odgovor: `Gospodarstvo može prijaviti svaki punoljetni korisnik. Prijava je besplatna i radi se s osobnog računa: Gospodarstva → Prijavi gospodarstvo.

U prijavu upisuješ naziv gospodarstva, BPG ili oznaku da gospodarstvo nije registrirano, mjesto, adresu i točku na karti, svoju ulogu (nositelj ili član), opis onoga što proizvodite i kako te broj telefona nositelja, odnosno svoj kad nositelj nema račun. Daješ izjavu da su podaci točni. Ako na tvom profilu još nije upisano ime i prezime, prijava ga traži; ono ide na tvoj profil, a ne na gospodarstvo, i drugima se prikazuje samo ako uključiš prikaz imena.

Zatim postavljaš najmanje tri oglasa hrane ili poljoprivrednih proizvoda u ime gospodarstva i, ako gospodarstvo može imati članove, pozivaš članove gospodarstva koje osobno poznaješ. Kad je sve spremno, prijavu šalješ Fondaciji na pregled.

Prije odobrenja Fondacija razgovara s nositeljem, telefonom ili uživo, da se uvjeri da gospodarstvo postoji i proizvodi ono što je navedeno; s ostalim članovima ne razgovara. Tim razgovorom ne ulaziš u Kolo i u njemu se ne traže dokumenti. Broj telefona vidi samo Fondacija, koristi ga samo za taj razgovor i briše ga kad odluči o prijavi; broj za popis onih koji žele da ih netko nazove ostavlja se posebno. Ako nešto nedostaje, prijava se vraća na dopunu s objašnjenjem što treba dopuniti.`,
      },
      {
        id: 106,
        pitanje: `Tko može biti član gospodarstva?`,
        odgovor: `Član gospodarstva je korisnik koji stalno ili povremeno radi na gospodarstvu. Može biti član samo jednog gospodarstva.

Članove poziva član gospodarstva koji je član Kola, i to ljude koje osobno poznaje; za pozvanoga odgovara onaj tko ga je pozvao. Pozvani prihvaća poziv, uz izjavu da radi na gospodarstvu i svoje ime i prezime. Gospodarstvo koje je prijavio kandidat ili gost Kola prima članove tek kad njega potvrdi član Kola, odnosno Fondacija.

Gospodarstvom na platformi upravljaju njegovi članovi koji su članovi Kola i onaj tko ga je prijavio. Za točnost podataka odgovara jedna osoba: nositelj upisanog gospodarstva, odnosno onaj tko je prijavu podnio kad gospodarstvo nije u upisniku.`,
      },
      {
        id: 107,
        pitanje: `Koliki je doprinos gospodarstva i kada se upisuje?`,
        odgovor: `Kad Fondacija odobri gospodarstvo, članovima pripadaju POENI po redu pristupanja: prvom članu 5.000, a drugom do šestog po 2.000. Gospodarstvo s jednim članom ima ukupno 5.000, s tri člana 9.000, a sa šest ili više 15.000 POENA.

POENI ti se upisuju kad ispuniš dva uvjeta: da imaš oglas kojim nešto nudiš, u ime gospodarstva ili osobni, i da si u Kolu. Do tada ih vidiš na ekranu POEN kao zabilježeni doprinos.

Doprinos gospodarstva možeš imati samo po jednom gospodarstvu.`,
      },
      {
        id: 108,
        pitanje: `Što znači oznaka DOMAĆE na oglasu?`,
        odgovor: `Kad član gospodarstva postavlja oglas, bira postavlja li ga u ime gospodarstva ili kao osobni oglas, na primjer kad nudi uslugu ili znanje koje nije vezano uz gospodarstvo.

Oglas u ime odobrenog gospodarstva nosi oznaku DOMAĆE i vodi na profil gospodarstva. Oznaka znači samo to da je oglas postavljen u ime gospodarstva koje je pristupilo sustavu. Zaklada ne provjerava i ne jamči podrijetlo, kvalitetu ni sigurnost ponuđenog; za to odgovara onaj koji je oglas postavio.

Iznos u oglasu određuje onaj tko oglas postavlja. POEN iz razmjene uvijek ide u osobni zapis onoga koji je oglas postavio; gospodarstvo nema zajednički zapis.`,
      },
      {
        id: 109,
        pitanje: `Vidi li se na karti moja adresa?`,
        odgovor: `Vidi se. Odobreno gospodarstvo je na karti točkom na točnoj lokaciji, uz naziv, mjesto, opis, oglase i nadimke članova, a adresa se ispisuje uz izjavu koju daješ u prijavi. Prikaz je uvjet doprinosa gospodarstva i traje dok gospodarstvo postoji. Točku možeš pomaknuti klikom na kartu.

Prikaz prestaje kad gospodarstvo prestane, na primjer brisanjem. Tada se članovima otpisuje doprinos gospodarstva, i kad im zapis time ode u minus. Minus nije dug: popunjava ga prvi POEN koji stigne. Prije brisanja vidiš koliko će ti biti otpisano.`,
      },
      {
        id: 110,
        pitanje: `Što ako je moje gospodarstvo prijavio netko drugi?`,
        odgovor: `Javi se Fondaciji. Prijava tuđeg gospodarstva bez znanja njegovih članova lažna je izjava. Kad je Fondacija utvrdi, gospodarstvo prestaje, a doprinos gospodarstva otpisuje se svima koji su bili članovi. Iz sustava se isključuje samo onaj tko je lažnu izjavu dao ili za nju znao. Svatko na koga se to odnosi dobiva obavijest i može podnijeti prigovor.`,
      },
    ],
  },
  {
    id: "zadruge",
    naslov: "Zadruge",
    uvod: "Zadruge su predviđene pravilima i još nisu počele.",
    pitanja: [
      {
        id: 111,
        pitanje: `Što je zadruga u KOLO sustavu?`,
        odgovor: `Zadruga je mjesto gdje susjedi zajedno primaju i dijele ono što proizvedu: doneseš krumpir iz svog vrta, zadruga ti prepiše POENE, a krumpir izdaje zadrugaru ili drugoj zadruzi.

Pravno, to je zadruga upisana u registar prema Zakonu o zadrugama, koja s Fondacijom ima ugovor o suradnji i djeluje u jednom naselju. Njome upravljaju zadrugari. Fondacija u njoj nema ni glas ni udio.`,
      },
      {
        id: 112,
        pitanje: `Kako se osniva zadruga u mom mjestu i tko može biti zadrugar?`,
        odgovor: `Prva zadruga u mjestu može se upisati u sustav kad u tom mjestu ima najmanje 50 ljudi u Kolu. U njezinu osnivanju pomaže Fondacija. Napredak svog mjesta vidiš na stranici „Zadruge“; mjesto kojem pripadaš ono je koje si naveo u računu. Svaka sljedeća zadruga u istom mjestu traži najmanje pet zadrugara.

Zadruga se najprije upisuje u registar prema Zakonu o zadrugama, a s Fondacijom sklapa ugovor o suradnji.

Zadrugar može biti samo netko tko je u Kolu i koga je zadruga primila po svojim pravilima, i to samo u jednoj zadruzi.`,
      },
      {
        id: 114,
        pitanje: `Kako izgleda razmjena preko zadruge?`,
        odgovor: `Doneseš zadruzi dobro, na primjer krumpir iz svog vrta. Zadruga ga prima na raspodjelu u ime i za račun zadrugara i pri primitku ti prepisuje POEN iz svog zapisa. Taj POEN je tvoj: trošiš ga u zadruzi, kod drugih korisnika ili ga zadržavaš.

Zadruga dobro izdaje zadrugaru ili drugoj zadruzi, a pri izdavanju se POEN vraća u zapis zadruge. Na isti način zadruga bilježi korištenje svoje opreme, mehanizacije ili zemljišta, usluge i zadatke za zajednicu.

Broj POEN-a za primitak, izdavanje i rad određuje zadruga, svojim tijelima i po svojim pravilima. Zaklada taj iznos ne određuje, ne preporučuje i ne odobrava.`,
      },
    ],
  },
  {
    id: "programi",
    naslov: "Programi podrške i zadaci za zajednicu",
    uvod: "Programi podrške i zadaci za zajednicu predviđeni su pravilima i još nisu počeli.",
    pitanja: [
      {
        id: 16,
        pitanje: `Što su programi podrške i koji postoje?`,
        odgovor: `Programi podrške predviđeni su za one čije se sudjelovanje u zajednici ne vidi kroz pojedinačna davanja i primanja. Još nisu počeli. Predviđena su četiri:

• Potpora majkama i drugim primarnim skrbnicima djeteta; iznos ovisi o broju i dobi djece.

• Potpora starijima, od 50 godina naviše; iznos raste s godinama.

• Potpora studentima, redovito upisanima na visokoškolsku ustanovu.

• Posebna podrška, za ljude u otežanim okolnostima (vidi sljedeće pitanje).

Prijava ide kroz platformu i otvorena je svima koji su u Kolu, i gostu Kola. Dokumenti se ne prilažu: unosiš samo podatke, na primjer datum rođenja djeteta. Da ispunjavaš uvjete, potvrđuje član Kola koji te osobno poznaje, odnosno Fondacija. POENI se zatim upisuju sami, dok prijava vrijedi, bez prijavljivanja pojedinačnih aktivnosti.

Uneseni podaci nisu javni, obrađuju se samo uz tvoju privolu, a privolu možeš povući kad želiš. Iznosi i bliži uvjeti nalaze se u Pravilniku o programima podrške.`,
      },
      {
        id: 18,
        pitanje: `Što je Posebna podrška i kako se prijavljuje?`,
        odgovor: `Posebna podrška program je za ljude u Kolu koji su u otežanim okolnostima. Dvije su osnove.

Prva je smanjena sposobnost: imaš rješenje nadležnog tijela o invaliditetu ili zbog bolesti ne možeš sudjelovati, ili si u tome bitno ograničen. Ako je ta osoba punoljetna i u Kolu, pravo je njezino; ako nije u Kolu ili je maloljetna, pravo ostvaruje onaj tko se o njoj skrbi, odnosno roditelj.

Druga je gubitak doma: u nepogodi, požaru, poplavi ili prisilnoj raseljenosti izgubio si dom ili imovinu potrebnu za život. Ta osnova traje dvanaest mjeseci od događaja.

Pri prijavi se traži samo da rješenje postoji, a ne njegov sadržaj, stupanj ni dijagnoza. Kod bolesti i gubitka doma dokaz je tvoja izjava, uz potvrdu člana Kola koji te osobno poznaje, odnosno Fondacije.

Ljudi u Kolu vide da primaš Posebnu podršku i koliko, ali ne i po kojoj osnovi. Osnovu vidiš ti i osoba koja u Fondaciji obrađuje prijavu.`,
      },
      {
        id: 20,
        pitanje: `Mogu li biti u više programa istodobno?`,
        odgovor: `Da, ako ispunjavaš uvjete za više programa; na primjer, majka koja studira. Svaki se program prijavljuje posebno.

Programi podrške i zadaci za zajednicu dijele zajednički dnevni okvir, koji ovisi o tome koliko ljudi u zajednici jedni drugima daju i primaju. Kad je toga malo, i iznosi su manji; kad nitko ništa ne daje i ne prima, okvira nema.`,
      },
      {
        id: 19,
        pitanje: `Što su zadaci za zajednicu?`,
        odgovor: `Zadaci za zajednicu su rad od kojeg korist imaju svi, a koji bi inače ostao nevidljiv: volontiranje, briga o starijima, rad u zajedničkim aktivnostima. Još nisu počeli.

Sve ide kroz objavljeni zadatak: netko ga objavi, netko tko je u Kolu prijavi se i izvrši ga, izvršenje se potvrdi, i tek se tada upisuju POENI. Na početku zadatke objavljuje i izvršenje potvrđuje Fondacija, a kad zajednica počne odlučivati, i Gornje Kolo i čuvari Kola.

Tarife po satu nema. Uz zadatak stoji predloženi broj POENA, ali koliko će se upisati ovisi o tome koliko je doprinosa toga dana.`,
      },
      {
        id: 64,
        pitanje: `Je li ovo posao? Imam li prihod, ugovor ili zajamčen mjesečni iznos?`,
        odgovor: `Ne. Zadatke biraš sam, radiš svojim tempom i možeš odustati kad želiš.

Iznos nije zajamčen: predloženi POEN je težina u raspodjeli dnevnog okvira, pa koliko će se upisati ovisi o tome koliko je doprinosa toga dana. Ono što toga dana ne stane u okvir ne prenosi se za sutra.`,
      },
    ],
  },
  {
    id: "porezi-legalnost",
    naslov: "Porez i propisi",
    pitanja: [
      {
        id: 47,
        pitanje: `Je li itko od regulatora (NBS, Porezna uprava, Povjerenik) potvrdio da je ovo zakonito ili samo Fondacija tako tvrdi?`,
        odgovor: `Ne. Nijedno tijelo nije izdalo mišljenje o KOLO sustavu i ne tražimo ga unaprijed. Sustav radi ovako: POEN se ne pretvara u dinare, novac ulazi samo u Fondaciju kao donacija na račun, a Fondacija ne drži tuđi novac. Ako tijelo postavi pitanje, odgovaramo mu i, ako treba, mijenjamo ono što sustav radi.

Za zaštitu osobnih podataka uvijek imaš pravo obratiti se Povjereniku za informacije od javnog značaja i zaštitu podataka o ličnosti.`,
        link: { href: "/pravna-pozicija", label: "Temelji KOLA" },
      },
      {
        id: 48,
        pitanje: `Redovito prodajem viškove (med, rakija, zimnica) ili pružam obrtničke usluge, treba li mi račun, PDV ili registrirana djelatnost? Tko snosi porez?`,
        odgovor: `KOLO ti ne obračunava porez i ne izdaje račune u tvoje ime. Za robu i usluge koje nudiš vrijede isti propisi kao i izvan platforme: ako inače izdaješ račun, izdaješ ga i ovdje. Ako redovito nudiš robu ili uslugu, posavjetuj se s knjigovođom.

Za neka dobra postoje i posebni propisi o proizvodnji, prometu i oglašavanju, osobito za alkoholna pića. Oni vrijede i ovdje, bez obzira na količinu. O rakiji i vinu postoji posebno pitanje.

Svoje porezne obveze vodiš sam, kao i izvan KOLA. Za robu, isporuku i dogovor odgovarate ti i druga strana; Fondacija nije strana u razmjeni.`,
      },
      {
        id: 123,
        pitanje: `Smijem li na Pijaci nuditi domaću rakiju ili vino?`,
        odgovor: `Rakija i vino na Pijaci nisu zabranjeni, ali KOLO ne mijenja nijedan propis koji se na njih odnosi: za alkoholna pića vrijede isti propisi o proizvodnji, prometu, trošarini i oglašavanju kao i izvan platforme.

Tko je upisan kao proizvođač, nudi ih kao i bilo gdje drugdje: u originalnom pakiranju, s deklaracijom i trošarinskom markicom. Za rakiju i vino proizvedene za vlastite potrebe propisi ne predviđaju promet, ni u malim količinama.

Oglas kojim nudiš alkoholno piće objavljuje se kao svaki drugi. Kad Fondacija utvrdi da se oglasom nudi alkoholno piće, označi ga i o tome te obavijesti. Takav oglas ne nosi doprinos za prvi oglas, ne računa se u oglase gospodarstva i ne nosi oznaku DOMAĆE. Fondacija ne provjerava je li ponuditelj registriran; za ono što nudi odgovara onaj tko nudi.

Za svoj slučaj pitaj Poreznu upravu, odnosno ministarstvo nadležno za poljoprivredu.`,
      },
      {
        id: 49,
        pitanje: `Utječe li sudjelovanje u KOLO sustavu i POEN na moju mirovinu ili socijalna davanja?`,
        odgovor: `Fondacija ti ne isplaćuje novac i POEN se ne pretvara u dinare. Kako to vidi služba koja ti isplaćuje mirovinu ili davanje, odlučuje ona; ako nisi siguran, pitaj PIO ili knjigovođu.

Ono što naplaćuješ u dinarima izvan sustava tvoja je djelatnost.`,
      },
    ],
  },
  {
    id: "zastite",
    naslov: "Zaštite i upravljanje",
    pitanja: [
      {
        id: 26,
        pitanje: `Tko kontrolira KOLO?`,
        odgovor: `Sada sve odluke donosi KOLO Fondacija, preko Upravnog odbora. Kad ukupni zapisani doprinos dosegne 1.000.000 POENA, uključuje se Gornje Kolo, u kojem glasuju čuvari Kola. Od tada Upravni odbor njegove odluke o pravilima usvaja i provodi. Odbiti ih može samo ako su protivne zakonu ili Statutu ili izlaze iz nadležnosti Gornjeg Kola, i to javno i s obrazloženjem. O dinarskim sredstvima Gornje Kolo daje preporuke, na koje Upravni odbor odgovara s obrazloženjem.`,
      },
      {
        id: 27,
        pitanje: `Što sprječava zlouporabu od strane admina ili osnivača?`,
        odgovor: `Nekoliko stvari, koje rade zajedno.

Nitko ne može stvoriti POEN ni iz čega: svaki upis ima isto takav minus u zapisu Protokola, pa je zbroj svih zapisa uvijek nula.

Protokol ne odlučuje po nahođenju. Sve upisuje po unaprijed objavljenim pravilima, a kod je javan i svatko ga može provjeriti.

Povijest se ne prepravlja: svaka ispravka ide novim zapisom, i to vide ljudi u Kolu.

Kad se uključi Gornje Kolo, o pravilima odlučuju čuvari Kola, a Upravni odbor njihove odluke provodi.`,
      },
      {
        id: 28,
        pitanje: `Što je Gornje Kolo i kada se uključuje?`,
        odgovor: `Gornje Kolo je tijelo u kojem čuvari Kola odlučuju o pravilima sustava. Ne bira se: čuvar Kola u njega ulazi kad aktivira ZRNO, a izlazi kad mu nijedno ZRNO više nije aktivno.

Uključuje se samo, kad ukupni zapisani doprinos dosegne 1.000.000 POENA. Do tada odluke donosi Fondacija. Nakon toga o izmjenama pravila i o programima odlučuje Gornje Kolo, a Upravni odbor njegove odluke provodi.

Glasuje se po kvadratnom korijenu: glasova imaš koliko je kvadratni korijen tvojih aktivnih ZRNA, pa 100 ZRNA daje 10 glasova, a 10.000 ZRNA 100. Tako odluku prije nosi širina sudjelovanja nego gomilanje.

Prijedlog može podnijeti svatko tko je u Kolu. O njemu se glasuje ako ga podrži barem jedan čuvar Kola; Fondacija ne odlučuje o tome hoće li se glasovati.`,
      },
    ],
  },
  {
    id: "sporovi",
    naslov: "Sporovi i nepoštovanje pravila",
    pitanja: [
      {
        id: 32,
        pitanje: `Što se događa kada se netko ne pridržava pravila?`,
        odgovor: `Sustav ima trajno pamćenje: svaki prepis ostaje zabilježen pod nadimkom i vidljiv ljudima u Kolu, pa loše ponašanje ostaje vidljivo.

Fondacija može privremeno suspendirati račun (najviše 30 dana, uz pravo korisnika da bude obaviješten o razlozima i da se očituje) ili pri težoj povredi pravila isključiti korisnika.

Isključeni korisnik gubi pristup, POEN i ZRNO otpisuju se Protokolu, osobni podaci se brišu, a nadimak se zamjenjuje neutralnom oznakom.`,
      },
      {
        id: 33,
        pitanje: `Mogu li podnijeti prigovor na odluku Fondacije?`,
        odgovor: `Da. Prigovor sa svog profila može podnijeti svaki korisnik, i prije ulaska u Kolo: na prepis povodom razmjene, na dio iz zajedničke nabave, na vaučer, na odluku o ulasku u Kolo, na suspenziju i isključenje, na odluku o programu, na odluku o gospodarstvu, njegovu prestanku i otpisu, na uklonjeni oglas, na netočan podatak o sebi i na svaku drugu odluku Fondacije koja se na njega odnosi.

Fondacija mora riješiti prigovor u roku od 30 dana, s obrazloženjem.

Istodobno možeš imati najviše tri otvorena prigovora iste vrste.`,
      },
    ],
  },
  {
    id: "privatnost-izlazak",
    naslov: "Privatnost i izlazak",
    pitanja: [
      {
        id: 34,
        pitanje: `Tko sve vidi moj nadimak i prepise?`,
        odgovor: `Ovisi o tome tko gleda.

Posjetitelj bez računa vidi zbirne brojeve sustava i oglase na Pijaci, bez pojedinačnih prepisa.

Kandidat Kola vidi iznose i vrijeme prepisa, bez nadimaka strana i bez stanja. Tuđi profil vidi sužen: nadimak, sliku, mjesto ako je prikazano, status, oglase i broj preporuka.

Tko je u Kolu, vidi nadimke, sve prepise s nadimcima strana, stanja i profile.

Popis donacija kandidati Kola i ljudi u Kolu vide jednako: ime javnog donatora, iznos i datum, bez nadimka.

Oglas na Pijaci (opis, iznos u POENIMA, mjesto, nadimak) vidi svatko. Kontakt i vezu s poviješću vide samo ljudi u Kolu.`,
      },
      {
        id: 121,
        pitanje: `Tko vidi moj broj kad tražim da me netko nazove?`,
        odgovor: `Popis vide samo članovi Kola. Ime i broj otvara jedan član Kola, klikom, najdulje na deset minuta, i dok su kod njega otvoreni, drugi ih ne vide. Fondacija bilježi tko je tvoje podatke otvorio. Taj zapis vidi samo Fondacija, ne izvozi se kroz platformu, a ti ga dobivaš na zahtjev na privatnost@ekolo.rs. Zahtjev, ime i broj s popisa brišu se kad uđeš u Kolo, kad povučeš privolu ili kad ugasiš korisnički račun.`,
      },
      {
        id: 56,
        pitanje: `Može li me netko prepoznati po iznosima i vremenu prepisa?`,
        odgovor: `Može. Nadimak te ne čini nevidljivim: iznosi, vrijeme i učestalost prepisa mogu posredno pokazati tko si, osobito u maloj sredini gdje se ljudi poznaju. Zapis pod nadimkom ugrađen je u sustav i ne može se isključiti.

Što te štiti: tvoje ime ne stoji ni u jednom zapisu POENA. Posjetitelj bez računa vidi samo zbirne brojeve, a pojedinačne prepise s nadimcima vide tek ljudi u Kolu. E-mail i mreža potvrda nikada nisu javni.

Na tebi je da nadimak ne sadrži podatke koji bi te odali.`,
      },
      {
        id: 35,
        pitanje: `Kako se štiti moja privatnost?`,
        odgovor: `Prikupljamo samo podatke koji su nužni za rad; to je jedan od temelja KOLA. U Kolo ulaziš preko čovjeka koji te poznaje, bez dokumenata, a platforma bilježi samo da je potvrda dana.

Fondacija ne prodaje podatke i ne dijeli ih s trećima za njihove svrhe. Obrađuju ih samo pružatelji infrastrukture u njezino ime, navedeni u Politici privatnosti, a nadležnim tijelima dostavljaju se samo kad zakon nalaže.

Svoje podatke možeš preuzeti kad želiš. Brisanjem računa brišu se osobni podaci, a brojčana povijest ostaje pod neutralnom oznakom.`,
      },
      {
        id: 78,
        pitanje: `Gdje se nalaze poslužitelji i prelaze li moji podaci granicu Srbije?`,
        odgovor: `Aplikacija i baza podataka nalaze se u Europskoj uniji, u Frankfurtu. Europska unija je na popisu država koje osiguravaju primjerenu razinu zaštite podataka.

Pružatelji te infrastrukture imaju sjedište u Sjedinjenim Američkim Državama, pa je odande moguć pristup radi podrške i održavanja. U Sjedinjenim Američkim Državama obrađuju se slike koje postavljaš, e-mailovi koje platforma šalje i, samo uz tvoj pristanak, podaci o posjećenosti. Popis izvršitelja obrade nalazi se u Politici privatnosti.

Tvoja prava (uvid, ispravak, brisanje, prenosivost i pritužba Povjereniku) ista su gdje god bili poslužitelji.`,
      },
      {
        id: 36,
        pitanje: `Kako izlazim iz sustava?`,
        odgovor: `Račun brišeš kad želiš, iz postavki profila. Prije toga možeš prepisati svoje POENE nekome drugome. Sve ZRNO se pri brisanju otpisuje, a POENI koji ostanu poništavaju se.

Osobni podaci se brišu: e-mail, ime i prezime, sve što si sam unio i oglasi. Nadimak se zamjenjuje neutralnom oznakom, a brojčana povijest prepisa ostaje, kako bi zbroj u evidenciji ostao točan. Fondacija zadržava unutarnju oznaku računa, pa su ti zapisi i dalje osobni podaci.

Kod i sadržaj koje si objavio pod otvorenim licencijama i dalje nose tvoje autorstvo.`,
      },
      {
        id: 37,
        pitanje: `Što s POENOM u slučaju smrti, može li se naslijediti?`,
        odgovor: `Ne. Pri smrti korisnika račun se gasi, a POEN i ZRNO otpisuju se Protokolu; ne nasljeđuju se.`,
      },
    ],
  },
  {
    id: "tehnika",
    naslov: "Tehnika i otvoreni kod",
    pitanja: [
      {
        id: 71,
        pitanje: `Kakav je sigurnosni model? Je li blockchain?`,
        odgovor: `Nije blockchain. Evidenciju vodi Protokol, na infrastrukturi koju drži Fondacija. Odlučivanje se s vremenom prenosi s osnivača na zajednicu, ali evidencija ostaje na jednom mjestu.

POEN se ne može iskovati: svaki upisani POEN ima isto takav minus u zapisu Protokola, a redovite automatske provjere potvrđuju da je zbroj svih zapisa nula. Ni admin ne može nekome ručno dodati POENE mimo objavljenih pravila.

Povijest se ne prepravlja: ispravci idu novim zapisom u suprotnom smjeru, a administratorske radnje se bilježe.

To je pravilo ugrađeno u softver, a ne kriptografsko jamstvo kakvo daje javni blockchain. Zato su tu i šifriranje podataka, redovite kopije na odvojenim mjestima i otvoreni kod koji svatko može pregledati.`,
      },
      {
        id: 80,
        pitanje: `Gdje je javni kod i mogu li ga sam pokrenuti?`,
        odgovor: `Cijeli izvorni kod javan je na GitHubu: https://github.com/alvaserbia-prog/kolo-platform-izvor

Možeš ga pregledati, preuzeti i pokrenuti vlastitu kopiju. Licencija AGPL-3.0 to dopušta uz jedan uvjet: ako svoju kopiju pustiš kao javni servis, moraš i sam objaviti svoj kod, sa svim izmjenama, pod istom licencijom. Upute za pokretanje nalaze se u datotekama README i .env.example.

Doprinosi kodu primaju se uz potpis o podrijetlu doprinosa, opisan u datoteci CONTRIBUTING. POENI za takav rad upisivat će se kroz zadatke za zajednicu, kad oni počnu.

Dokumentacija i tekstovi su pod licencijom CC BY-SA 4.0.`,
      },
    ],
  },
];
