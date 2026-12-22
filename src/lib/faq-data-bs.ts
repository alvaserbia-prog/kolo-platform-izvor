import type { FaqSekcija } from "./faq-data";

export const FAQ_SEKCIJE_BS: FaqSekcija[] = [
  {
    id: "pocetnici",
    naslov: "Za početnike",
    pitanja: [
      {
        id: 42,
        pitanje: `Ne poznajem nikoga u Kolu, može li me neko uvesti?`,
        odgovor: `Može. Izaberi „Želim da me neko nazove“. Ostaviš mjesto, par riječi o sebi, kada si dostupan i broj telefona. Nazvat će te član Kola, najkasnije za sedam dana. Ako nakon razgovora procijeni da ti može odgovarati, uvodi te u Kolo i postaješ gost Kola. Razgovor ga na to ne obavezuje.

Poznanstvo često nastane i u samom Kolu: kad nekome nešto daš ili od njega primiš uživo, ta osoba te upozna i može te potvrditi. Potvrda može i na daljinu, ako te onaj ko potvrđuje zaista poznaje.

Ko vidi tvoj broj, piše u odjeljku „Privatnost i izlazak“.`,
      },
      {
        id: 43,
        pitanje: `Da li je zaista besplatno, moram li uplatiti ili donirati?`,
        odgovor: `Besplatno je. Nema pretplate, provizije ni plaćenih funkcija, a u Kolo te ne uvodi uplata nego čovjek.

Donacije još nisu počele, a kad počnu, bit će dobrovoljne i neće biti uslov ni za šta. POENI ti se upisuju i bez ijednog dinara: za prvi oglas, kad uđeš u Kolo ili nekoga uvedeš, a prepiše ti ih i onaj kome nešto daš.`,
      },
      {
        id: 44,
        pitanje: `Koji mi je prvi korak i kako dolazim do POENA?`,
        odgovor: `Prvi korak je prvi oglas: objavi ono što imaš ili znaš, i prije nego što uđeš u Kolo. Oglas mora imati naslov, opis, fotografiju, kategoriju i mjesto. Kad Fondacija odobri tvoj prvi oglas kojim nešto nudiš, upisuje ti se 1.000 POENA, jednom po nalogu.

Drugi korak je ulazak u Kolo. Tebi i onome ko te je potvrdio ili uveo upisuje se po 1.000 POENA, čim ostvariš prvi doprinos, na primjer taj oglas.

Nakon toga POENE dobijaš kad nekome nešto daš ili uradiš, jer ti ih on prepiše, i kad nekoga uvedeš ili potvrdiš: po 1.000 POENA tebi i njemu, kad on ostvari prvi doprinos. Zadaci za zajednicu i programi podrške još nisu počeli.`,
      },
      {
        id: 45,
        pitanje: `Koliko mi vremena oduzima, moram li biti stalno aktivan?`,
        odgovor: `Ne moraš. Ne postoji minimum prijavljivanja, doprinosa ni razmjene koji bi morao ispuniti da bi zadržao nalog.

Uključuješ se koliko želiš i kada želiš. Zadaci za zajednicu, razmjena na Pijaci i upis ZRNA su mogućnosti, a ne dužnosti. Nema minimalnog trajanja ni otkaznog roka.

Kad pauziraš, tvoj zapis te čeka. POEN ti ne ističe, ostaje u tvom zapisu dok ga ne prepišeš drugome ili dok ne zatvoriš nalog.

Iz sistema izlaziš u svakom trenutku, iz postavki profila.`,
      },
      {
        id: 46,
        pitanje: `Šta je nadimak, moram li otkriti pravo ime ili dostaviti ličnu kartu?`,
        odgovor: `Nadimak je ime koje sam biraš i pod kojim te drugi vide. Bolje je da ne sadrži tvoje pravo ime: u maloj sredini nadimak, mjesto i ono što nudiš mogu otkriti ko si.

Pri registraciji tražimo samo nadimak, e-mail i lozinku. Ne tražimo JMBG, ličnu kartu ni fotografiju, ni tada ni pri ulasku u Kolo: da si stvaran, potvrđuje čovjek koji te zna.

Ime i prezime traže se samo za pet stvari: gazdinstvo, javnu donaciju, zadrugu, prijavu pokroviteljstva i poziv telefonom. Drugima se prikazuju samo ako uključiš prikaz imena. Ime i broj telefona možeš sam pokazati ljudima u Kolu i to povući kad hoćeš. Bez njih gubiš samo lakši dogovor. E-mail adresa nikada nije javno vidljiva.`,
      },
      {
        id: 76,
        pitanje: `Kako prepoznati prevaru, šta KOLO nikad neće tražiti od mene?`,
        odgovor: `Ako neko traži nešto sa ovog spiska, to nije Fondacija, to je neko ko se predstavlja kao Fondacija.

Nikad ne tražimo novac za pristup. Registracija i korištenje su besplatni. Donacija i pokroviteljstvo su dobrovoljni i uplaćuju se isključivo preko zvaničnih kanala na ekolo.rs, nikad na privatni račun i nikad na osnovu poruke koja te požuruje.

Nikad ne tražimo lozinku, PIN ni broj platne kartice. Niko iz Fondacije neće od tebe zatražiti lozinku ni kod iz poruke. Lozinku unosi samo na ekolo.rs, nikad na stranici do koje si došao preko linka iz poruke ili e-maila.

Za registraciju i za ulazak u Kolo ne tražimo dokumente. Ni JMBG, ni sliku lične karte ili pasoša. Ulazak u Kolo počiva na poznanstvu, a ne na ispravama.

POEN se ne unovčava. Ne mijenja se za dinare, ne preprodaje se i Fondacija ga ne otkupljuje. Svaka ponuda koja obećava zaradu, povrat novca ili pretvaranje POENA u dinare je pokušaj prevare, ma ko ti je poslao.

Na Pijaci prepiši POEN tek kad primiš robu ili uslugu. Ako te neko požuruje da prepišeš unaprijed, odustani od razmjene.

Ako naiđeš na bilo šta od ovoga: ne dijeli podatke, ne klikći na link i piši nam na kontakt@ekolo.rs.`,
      },
      {
        id: 82,
        pitanje: `Razmjenjujem s nekim ko još nije u Kolu, koliki je rizik?`,
        odgovor: `Rizik snosiš ti: ako prepišeš POENE, a ne dobiješ ono što je dogovoreno, prepis se ne poništava sam. Zato POENE prepiši tek kad primiš robu ili uslugu.

Šta znače oznake. Člana Kola je potvrdio neko ko ga lično zna. Gost Kola je uveden u Kolo, ali ga član Kola koji ga lično zna još nije potvrdio. Za obojicu neko odgovara: onaj ko ih je potvrdio, odnosno uveo. Kandidat Kola još nije u Kolu i njegov oglas to pokazuje oznakom.

Ako razmjena propadne, sa svog profila možeš podnijeti prigovor Fondaciji, u roku od 30 dana od prepisa. Druga strana ima sedam dana da se izjasni, pa Fondacija odlučuje, uz obrazloženje. Ako poništi prepis, vraća ti se cijeli iznos.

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
        pitanje: `Kako ulazim u Kolo i šta mi to donosi?`,
        odgovor: `U Kolo te uvodi neko ko je već u njemu. Ako te potvrdi član Kola koji te lično zna, postaješ član Kola. Ako te uvede član Kola nakon razgovora telefonom ili gost Kola koji te zna, postaješ gost Kola. U oba slučaja pokažeš ili izdiktiraš svoj kod. Dokumenti se ne traže.

Šta možeš i prije ulaska: objavljuješ oglase, koliko hoćeš, odgovaraš onima koji ti se jave, prepisuješ i primaš POENE, uzimaš vaučere i sam pišeš oglašivačima, do tri nova razgovora dnevno. Dok nisi u Kolu, tvoj oglas nosi oznaku da još nisi u lancu poznanstava.

Šta dobijaš ulaskom: kontakt telefon sa oglasa, razgovor bez dnevnog ograničenja i pun pregled zapisa, s nadimcima. Tebi i onome ko te je uveo upisuje se po 1.000 POENA, čim ostvariš prvi doprinos. Kad počnu, ulazak otvara i programe podrške, zadruge, nabavke i ZRNO.

Gosta Kola kasnije potvrđuje član Kola koji ga lično zna. Član Kola, za razliku od gosta, potvrđuje druge za članove.`,
      },
      {
        id: 125,
        pitanje: `Kako da nekome pošaljem pozivnicu?`,
        odgovor: `Pozivnicu šalje svako ko je u Kolu. U meniju ili na Početnoj pritisni „Pozovi u Kolo“ i pošalji pozivnicu onako kako se inače čujete: Viberom, porukom, imejlom. Kad ta osoba otvori nalog i označi da te poznaje, pojavit će se na tvojoj stranici Poznanstva, a ti je tada uvodiš u Kolo. Šalji je samo ljudima koje lično poznaješ, jer za svakoga koga uvedeš odgovaraš ti.`,
      },
      {
        id: 126,
        pitanje: `Dobio sam pozivnicu. Šta dalje?`,
        odgovor: `Otvori nalog preko linka iz pozivnice i označi da poznaješ osobu koja te poziva. Kad i ona označi isto, u Kolu si. Ako je ne poznaješ, pritisni „Ne poznajem ovu osobu“. U Kolo tada ulaziš tako što ostaviš broj, pa te nazove član Kola.`,
      },
      {
        id: 118,
        pitanje: `Koliko ljudi mogu potvrditi ili uvesti?`,
        odgovor: `Broj nije ograničen, ograničen je tempo: najviše pet potvrda u 24 sata. Broje se sve tvoje potvrde i uvođenja, uključujući one sa spiska povezanih. Svaka prestaje da se broji 24 sata pošto je data, pa tek tada možeš sljedeću. Uz treću, četvrtu i petu stiže upozorenje. Sve ostalo radi kao i inače. Ako uvodiš više ljudi, rasporedi potvrde kroz nekoliko dana.`,
      },
      {
        id: 119,
        pitanje: `Šta ako ode onaj ko me je potvrdio, ili se utvrdi da je potvrda lažna?`,
        odgovor: `Ako onaj ko te je potvrdio ili uveo ugasi nalog, tvoj položaj i POEN ostaju. Poništava ih samo utvrđena lažnost, a ona se cijeni po čovjeku i ne prenosi se na one koje je taj čovjek potvrdio.

Kome se poništi ulazak u Kolo, postaje kandidat Kola: nalog ostaje, a u Kolo ga ponovo može uvesti ili potvrditi neko ko ga lično zna. Kome se poništi samo potvrda, ostaje gost Kola.

Ko potvrdi ili uvede nekoga ko nije stvarna osoba, gubi tih 1.000 POENA, i kad ih je već potrošio, pa mu zapis ide u minus. Lažna potvrda je teža povreda Uslova korištenja i po pravilu povlači isključenje.`,
      },
      {
        id: 8,
        pitanje: `Živim van Srbije, mogu li učestvovati?`,
        odgovor: `Možeš. Državljanstvo se ne pita, a dokumenti se ne traže. Gdje živiš, zna se po mjestu koje upišeš u nalog.

Ko živi van Srbije otvara nalog, objavljuje oglase, daje i prima, piše drugima i ulazi u Kolo kao i svi ostali: uvodi ga neko ko ga poznaje, a taj može biti bilo gdje. Ko živi u Bosni i Hercegovini može prijaviti i gazdinstvo.

Za sada im nisu otvoreni donacije, vaučeri, pokroviteljstvo, nabavke, zadaci za zajednicu, zadruge i programi podrške.

Akti su doneseni na srpskom i ta verzija je mjerodavna; prijevodi su pomoć čitaocu.`,
      },
      {
        id: 9,
        pitanje: `Mogu li imati više naloga ili nadimaka?`,
        odgovor: `Ne. Pravilo je jedan čovjek, jedan nalog, i to je uslov korištenja. Ko otvori drugi nalog, može biti isključen.

Drugi nalog nema ni svrhe: u Kolo ga mora uvesti čovjek koji tvrdi da te poznaje i koji za netačnu tvrdnju odgovara.

Nadimak je jedan. Kako se mijenja, piše u pitanju „Mogu li promijeniti nadimak?“.`,
      },
      {
        id: 124,
        pitanje: `Mogu li djeca imati nalog?`,
        odgovor: `Ne. Nalog otvara samo punoljetna osoba: pri registraciji potvrđuješ da imaš najmanje 18 godina. Uzrast ne provjeravamo, ali nalog za koji se utvrdi da ga je otvorilo maloljetno lice gasimo; to nije isključenje, pa se nalog može ponovo otvoriti nakon osamnaestog rođendana.

Ono što je dječje (odjeću, knjige, igračke) nudi i traži roditelj, sa svog naloga.`,
      },
      {
        id: 10,
        pitanje: `Mogu li promijeniti nadimak?`,
        odgovor: `Možeš, najviše jednom u trideset dana. Promjena važi odmah: cijeli nalog, s historijom, drugi vide pod novim nadimkom, a stari se više ne vidi.

Nadimak smije sadržavati latinična slova, cifre i znakove _ . - bez razmaka i bez slova č, ć, š, ž i đ. Ranije podijeljene veze ka tvom profilu rade i dalje, a napušteni nadimak ne može uzeti niko drugi.`,
      },
    ],
  },
  {
    id: "pijaca-donacije",
    naslov: "Pijaca",
    pitanja: [
      {
        id: 39,
        pitanje: `Da li je razmjena na Pijaci prodaja?`,
        odgovor: `Razmjena je dogovor dvije strane: jedan daje robu ili uslugu, drugi mu prepiše POEN onoliko koliko je oglašivač tražio.

Ako kroz Pijacu obavljaš djelatnost, tvoje poreske obaveze su iste kao i van nje.`,
      },
      {
        id: 60,
        pitanje: `Kako odrediti iznos u oglasu?`,
        odgovor: `Iznos u POENIMA određuješ sam. Niko ga ne propisuje i ne ograničava. Mnogi polaze od cijene koju to ionako ima u dinarima.

Traži se samo poštenje: tačan opis, stvarna količina i svi uslovi. Lažan ili obmanjujući opis nije dozvoljen. Isporuku, rok i dodatne uslove dogovaraš s drugom stranom.`,
      },
      {
        id: 41,
        pitanje: `Je li moj oglas na Pijaci javno vidljiv?`,
        odgovor: `Da. Sadržaj oglasa (opis, iznos u POENIMA, lokacija i tvoj nadimak) vidljiv je svim posjetiocima, uključujući neregistrovane, da bi razmjena bila dostupna i laka za pronalaženje. Dok nisi u Kolu, oglas nosi i vidljivu oznaku da oglašivač još nije u lancu poznanstava.

Šta nije javno: tvoj kontakt telefon vide samo ljudi u Kolu. Da ti piše povodom oglasa može svako ko ima nalog, a ko još nije u Kolu do tri nova razgovora dnevno. Neregistrovanima tvoj nadimak na oglasu ne vodi ka profilu, a korisnicima vodi samo do suženog profila, bez historije prepisa.`,
      },
      {
        id: 31,
        pitanje: `Ko odgovara ako razmjena ne uspije i kako se rješavaju sporovi?`,
        odgovor: `Za robu, isporuku i dogovor odgovarate vas dvoje; Fondacija nije strana u razmjeni. Zato prije razmjene dogovorite stanje robe, rok i šta ako nešto ne valja.

Ako nešto pođe naopako, prvo pokušajte riješiti među sobom. Ako se dogovorite da se nešto vrati, POENI se vraćaju novim prepisom u suprotnom smjeru. Za sada možeš zatražiti i dobrovoljno posredovanje Fondacije, koje ne obavezuje.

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
        pitanje: `Šta je POEN i ima li vrijednost u dinarima?`,
        odgovor: `POEN je zapis o tome koliko si dao i koliko primio. Postoji samo u evidenciji Protokola i ne može se iznijeti iz sistema.

Vrijednost u dinarima nema. Iznos u oglasu određuješ sam, a većina ljudi pođe od cijene koju to ionako ima. Fondacija računa u dinarima samo kad upisuje POENE za donaciju ili pokroviteljstvo, po pravilu jedan dinar, jedan POEN. Obrnuto ne važi: POEN se ne pretvara u dinare, a Fondacija ga ne otkupljuje i ne garantuje mu vrijednost.`,
      },
      {
        id: 2,
        pitanje: `Mogu li POEN unovčiti ili prodati za novac?`,
        odgovor: `Ne. POEN ne možeš zamijeniti za dinare, stranu valutu ni bilo koje drugo sredstvo plaćanja. Fondacija ga ne otkupljuje i ne mijenja.

Ono što možeš: prepisati ga drugome za ono što ti je dao, robu, uslugu ili znanje (i na Pijaci), ili njime upisati ZRNO.

Prodaja POENA za novac zabranjena je Uslovima korištenja i povlači suspenziju ili isključenje. Fondacija u takvim zamjenama ne posreduje i za njih ne odgovara, a svaki prepis ostaje trajno zabilježen u evidenciji.`,
      },
      {
        id: 3,
        pitanje: `Da li POEN ističe?`,
        odgovor: `Ne. POEN ostaje u tvom zapisu dok ga ne prepišeš drugom korisniku ili dok ne obrišeš nalog.

Rok trajanja nije isključen zauvijek: mehanizam „starenja“ POENA, koji bi podsticao cirkulaciju umjesto gomilanja, bio bi suštinska izmjena sistema. O tome bi odlučivalo Gornje Kolo glasanjem. Fondacija to ne može uvesti sama.`,
      },
      {
        id: 4,
        pitanje: `Šta je ZRNO i čemu služi?`,
        odgovor: `ZRNO je zapis u evidenciji Protokola, odvojen od POENA: jedan od ukupno 1.000.000, koji upisuješ POENOM po obračunskom koeficijentu. Aktivirano ZRNO daje glas u odlukama o pravilima sistema, a slobodno ga možeš otpisati, i tada ti se po koeficijentu upisuju POENI. Uključuje se kad ukupan zapisani doprinos dostigne 1.000.000 POENA.

ZRNO upisuje ko je u Kolu. Član Kola upisom postaje čuvar Kola. Gost Kola ga može upisati, ali ostaje gost i ne aktivira ga dok ga ne potvrdi član Kola.

Glas daje samo aktivno ZRNO. Glasova imaš koliko je kvadratni korijen tvojih aktivnih ZRNA: ko ima sto puta više ZRNA, ima deset puta više glasova. Tako niko ne može preuzeti odlučivanje gomilanjem. Glas možeš prepustiti samo drugom čuvaru Kola.

Otpis ne vraća isti broj POENA, i to ti kažemo otvoreno: koeficijent se do tada mogao promijeniti, u oba smjera. Tvoj vlastiti upis i otpis ga ne pomjeraju. Zato ZRNO ne upisuješ da bi dobio više POENA, nego zato što hoćeš glas u odlukama.

ZRNO se ne prepisuje drugome, ne nasljeđuje se i niko ti po njemu ništa ne isplaćuje.`,
      },
      {
        id: 40,
        link: { href: "/pravna-pozicija", label: "Temelji KOLA" },
        pitanje: `Je li ovo neka piramida ili kripto?`,
        odgovor: `Nije ni jedno ni drugo.

Zašto nije piramida. Piramidalna šema radi tako što pridošlice plaćaju da bi raniji zaradili. Ovdje se ulaz ne plaća, POEN se ne pretvara u dinare i ne postoji nivo ispod tebe: ništa ne teče naviše. Kad nekoga potvrdiš ili uvedeš u Kolo, upiše se po 1.000 POENA i tebi i njemu, jednokratno i isto za oboje. Od svega što ta osoba kasnije radi ti nemaš ništa; provizije od tuđih doprinosa nema.

Zašto nije kripto. Kriptovaluta postoji na blockchain mreži, ima tržišnu cijenu i kupuje se i prodaje na berzi. POEN je zapis u evidenciji koju vodi Fondacija, ne token na berzi. Fondacija ga ne prodaje, a u dinare se ne pretvara.

Odakle POEN dolazi. Niko ne može sam sebi upisati POEN. Nastaje jedino tako što ga Protokol upiše po unaprijed zapisanom pravilu, i svaki upisani POEN ima isti takav minus u evidenciji Protokola. Zato je količina POENA u opticaju uvijek tačno jednaka zbiru zabilježenih doprinosa. Ništa ne nastaje ni iz čega.

POEN je zapis o tome koliko si dao i koliko primio, bliži knjigovodstvenoj stavci nego novcu. Vrijednost je u ljudima koji jedni drugima pomažu, ne u špekulaciji.`,
      },
      {
        id: 51,
        pitanje: `Šta ako sistem propadne ili Fondacija prestane s radom, gubim li sve?`,
        odgovor: `Da budemo otvoreni: ako sistem jednog dana stane, tvoj zapis prestaje vrijediti kao mogućnost razmjene. To jeste gubitak. Ali nije novčani gubitak, i evo zašto.

Fondacija ti nije dužna novac, ni dok sistem radi ni ako prestane, jer se POEN ne pretvara u dinare.

Ono što si već razmijenio ostaje tvoje. Sve što je prešlo iz ruke u ruku dogodilo se stvarno i to niko ne poništava. Isto važi i za ljude koje si upoznao.

Fondacijom se niko ne može okoristiti. Po Statutu, u slučaju prestanka rada preostala imovina ne pripada osnivačima ni bilo kome privatno, nego se predaje drugoj fondaciji, zadužbini ili udruženju s istim ili sličnim ciljevima, s prednošću za one koji rade u duhu solidarne ekonomije. Niko se ne može obogatiti gašenjem sistema.

Sistem može nastaviti i bez nas. Kod na kojem KOLO radi je javan i objavljen na GitHub-u, svako ga može uzeti, pokrenuti i nastaviti. Softver je pod licencom AGPL-3.0, a sadržaj pod CC BY-SA. Ako konkretna organizacija nestane, alat i znanje ostaju. Zajedničko dobro ne prestaje gašenjem jedne organizacije.`,
      },
      {
        id: 54,
        pitanje: `Osnivački kanal upisuje do 2.400.000 POENA „osnivačima“, nije li to vrh koji sam sebi upisuje novac?`,
        odgovor: `Ne. Osnivački kanal bilježi u POENIMA rad obavljen prije nego što je platforma postojala: projektovanje sistema, pisanje pravila, pravnu i organizacionu pripremu, kao i troškove koje su osnivači snosili lično. Tada nije bilo gdje da se zabilježi, pa se bilježi naknadno. Troškovi im se ne vraćaju: nisu dobili nazad ni dinar, nego zapis u istoj evidenciji kao i svi drugi.

Osnivača je pet i taj krug se ne može proširiti.

Upis ide postepeno: jedan korak od 24.000 POENA upisuje se tek kad ukupan broj POENA u sistemu poraste za narednih 100.000. Kad kanal dostigne 2.400.000, trajno se zatvara, a udio osnivača odatle samo pada.

Veći zapis ne daje srazmjerno veću moć, jer se u Gornjem Kolu glasa po kvadratnom korijenu.

Ukupan upisani iznos, broj koraka i preostalo do granice stoje na stranici „Osnivački doprinos“. Udjele po osnivaču, uz nadimke, vide ljudi u Kolu.`,
      },
    ],
  },
  {
    id: "podrzi",
    naslov: "Podrži KOLO",
    uvod: "Pokroviteljstvo u dobrima funkcioniše; pokroviteljstvo u novcu još nije počelo.",
    pitanja: [
      {
        id: 24,
        pitanje: `Šta su pokrovitelji i koja je razlika u odnosu na donaciju?`,
        odgovor: `Pokrovitelji su firme, preduzetnici, udruženja i nosioci registrovanih poljoprivrednih gazdinstava koji podržavaju rad Fondacije. Za sada dobrima; pokroviteljstvo u novcu još nije počelo.

Pokrovitelj nema nalog. POENI se upisuju onome ko je pokrovitelja upisao i podnio prijavu, a taj mora biti u Kolu. Za svaki dinar vrijednosti dobara upisuje se jedan POEN; izuzetak je hrana, kod koje koeficijent zavisi od načina proizvodnje. Najmanja prijava je 10.000 dinara.

Svi pokrovitelji su javno prikazani na stranici „Pokrovitelji“. Poreze i knjiženje pokrovitelj vodi sam, a sa platforme preuzima potvrdu o predaji.`,
      },
    ],
  },
  {
    id: "gazdinstva",
    naslov: "Gazdinstva",
    pitanja: [
      {
        id: 103,
        link: { href: "/gazdinstva", label: "Mapa domaćih proizvođača" },
        pitanje: `Šta je gazdinstvo u KOLO sistemu i zbog čega je važno?`,
        odgovor: `Najvažnije što se u zajednici razmjenjuje je hrana. Svaki kilogram krompira, litar mlijeka ili tegla meda uzeti od domaćeg proizvođača ostaju među nama, zajedno s radom koji je u njih uložen i povjerenjem između onoga ko proizvodi i onoga ko jede.

Gazdinstvo je domaćinstvo koje proizvodi hranu ili poljoprivredne proizvode i nudi ih na Pijaci. Gazdinstvo nije korisnik sistema i nema svoj zapis u Protokolu: njegovi članovi učestvuju svaki sa svog naloga, a doprinos gazdinstva upisuje se u lični zapis svakog člana.

Odobrena gazdinstva su prikazana na mapi domaćih proizvođača, pa svako može vidjeti ko u njegovom mjestu ili okolini proizvodi hranu i šta nudi.`,
      },
      {
        id: 104,
        pitanje: `Da li moram biti upisan u Registar poljoprivrednih gazdinstava?`,
        odgovor: `Ne. Ako imaš baštu, voćnjak, kokoške, košnice ili praviš domaću hranu i nudiš je drugima, gazdinstvo možeš prijaviti i kad nije upisano u registar. Uslovi su isti za upisano i neupisano gazdinstvo.

Ako je upisano, u prijavu upisuješ broj poljoprivrednog gazdinstva (BPG). Izvod iz registra se ne prilaže, a BPG se drugima ne prikazuje.`,
      },
      {
        id: 105,
        pitanje: `Kako se prijavljuje gazdinstvo i koliko to košta?`,
        odgovor: `Gazdinstvo može prijaviti svaki punoljetan korisnik. Prijava je besplatna i radi se sa ličnog naloga: Gazdinstva → Prijavi gazdinstvo.

U prijavu upisuješ naziv gazdinstva, BPG ili oznaku da gazdinstvo nije registrovano, mjesto, adresu i tačku na mapi, svoju ulogu (nosilac ili član), opis onoga što proizvodite i kako, i broj telefona nosioca, odnosno svoj kad nosilac nema nalog. Daješ izjavu da su podaci tačni. Ako na tvom profilu još nije upisano ime i prezime, prijava ga traži; ono ide na tvoj profil, ne na gazdinstvo, i drugima se prikazuje samo ako uključiš prikaz imena.

Zatim postavljaš najmanje tri oglasa hrane ili poljoprivrednih proizvoda u ime gazdinstva i, ako gazdinstvo može imati članove, pozivaš članove gazdinstva koje lično znaš. Kad je sve spremno, prijavu šalješ Fondaciji na pregled.

Prije odobrenja Fondacija razgovara s nosiocem, telefonom ili uživo, da se uvjeri da gazdinstvo postoji i proizvodi ono što je navedeno; s ostalim članovima ne razgovara. Tim razgovorom ne ulaziš u Kolo i u njemu se ne traže dokumenti. Broj telefona vidi samo Fondacija, koristi ga samo za taj razgovor i briše ga kad odluči o prijavi; broj za spisak onih koji žele da ih neko nazove ostavlja se posebno. Ako nešto nedostaje, prijava se vraća na dopunu s objašnjenjem šta treba dopuniti.`,
      },
      {
        id: 106,
        pitanje: `Ko sve može biti član gazdinstva?`,
        odgovor: `Član gazdinstva je korisnik koji stalno ili povremeno radi na gazdinstvu. Može biti član samo jednog gazdinstva.

Članove poziva član gazdinstva koji je član Kola, i to ljude koje lično zna; za pozvanog odgovara onaj ko ga je pozvao. Pozvani prihvata poziv, uz izjavu da radi na gazdinstvu i svoje ime i prezime. Gazdinstvo koje je prijavio kandidat ili gost Kola prima članove tek kad njega potvrdi član Kola, odnosno Fondacija.

Gazdinstvom na platformi upravljaju njegovi članovi koji su članovi Kola i onaj ko ga je prijavio. Za tačnost podataka odgovara jedno lice: nosilac upisanog gazdinstva, odnosno onaj ko je prijavu podnio kad gazdinstvo nije u registru.`,
      },
      {
        id: 107,
        pitanje: `Koliki je doprinos gazdinstva i kad se upisuje?`,
        odgovor: `Kad Fondacija odobri gazdinstvo, članovima pripadaju POENI po redu pristupanja: prvom članu 5.000, a drugom do šestog po 2.000. Gazdinstvo s jednim članom ima ukupno 5.000, s tri člana 9.000, a sa šest ili više 15.000 POENA.

POENI ti se upisuju kad ispuniš dva uslova: da imaš oglas kojim nešto nudiš, u ime gazdinstva ili lični, i da si u Kolu. Do tada ih vidiš na ekranu POEN kao zabilježen doprinos.

Doprinos gazdinstva možeš imati samo po jednom gazdinstvu.`,
      },
      {
        id: 108,
        pitanje: `Šta znači oznaka DOMAĆE uz oglas?`,
        odgovor: `Kad član gazdinstva postavlja oglas, bira da li ga postavlja u ime gazdinstva ili kao lični oglas, na primjer kad nudi uslugu ili znanje koje nije vezano za gazdinstvo.

Oglas u ime odobrenog gazdinstva nosi oznaku DOMAĆE i vodi na profil gazdinstva. Oznaka znači samo to da je oglas postavljen u ime gazdinstva koje je pristupilo sistemu. Fondacija ne provjerava i ne jamči porijeklo, kvalitet ni sigurnost ponuđenog; za to odgovara onaj ko je oglas postavio.

Iznos u oglasu određuje onaj ko oglas postavlja. POEN iz razmjene uvijek ide u lični zapis onoga ko je oglas postavio; gazdinstvo nema zajednički zapis.`,
      },
      {
        id: 109,
        pitanje: `Je li moja adresa vidljiva na mapi?`,
        odgovor: `Vidi se. Odobreno gazdinstvo je na mapi tačkom na tačnoj lokaciji, uz naziv, mjesto, opis, oglase i nadimke članova, a adresa se ispisuje uz izjavu koju daješ u prijavi. Prikaz je uslov doprinosa gazdinstva i traje dok gazdinstvo postoji. Tačku možeš pomjeriti klikom na mapu.

Prikaz prestaje kad gazdinstvo prestane, na primjer brisanjem. Tada se članovima otpisuje doprinos gazdinstva, i kad im zapis time ode u minus. Minus nije dug: popunjava ga prvi POEN koji stigne. Prije brisanja vidiš koliko će ti biti otpisano.`,
      },
      {
        id: 110,
        pitanje: `Šta ako je neko drugi prijavio moje gazdinstvo?`,
        odgovor: `Javi se Fondaciji. Prijava tuđeg gazdinstva bez znanja njegovih članova je lažna izjava. Kad je Fondacija utvrdi, gazdinstvo prestaje, a doprinos gazdinstva se otpisuje svima koji su bili članovi. Iz sistema se isključuje samo onaj ko je lažnu izjavu dao ili za nju znao. Svako na koga se to odnosi dobija obavještenje i može podnijeti prigovor.`,
      },
    ],
  },
  {
    id: "zadruge",
    naslov: "Zadruge",
    uvod: "Zadruge su predviđene pravilima, ali još nisu počele.",
    pitanja: [
      {
        id: 111,
        pitanje: `Šta je zadruga u sistemu KOLO?`,
        odgovor: `Zadruga je mjesto gdje komšije zajedno primaju i dijele ono što proizvedu: doneseš krompir sa svoje bašte, zadruga ti prepiše POENE, a krompir izdaje zadrugaru ili drugoj zadruzi.

Pravno, to je zadruga upisana u registar po Zakonu o zadrugama, koja s Fondacijom ima ugovor o saradnji i djeluje u jednom naselju. Njome upravljaju zadrugari. Fondacija u njoj nema ni glas ni udio.`,
      },
      {
        id: 112,
        pitanje: `Kako se osniva zadruga u mom mjestu i ko može biti zadrugar?`,
        odgovor: `Prva zadruga u mjestu može se upisati u sistem kad u tom mjestu ima najmanje 50 ljudi u Kolu. U njenom osnivanju pomaže Fondacija. Napredak svog mjesta vidiš na stranici „Zadruge“; mjesto kojem pripadaš je ono koje si naveo u nalogu. Svaka sljedeća zadruga u istom mjestu traži najmanje pet zadrugara.

Zadruga se najprije upisuje u registar po Zakonu o zadrugama, a s Fondacijom zaključuje ugovor o saradnji.

Zadrugar može biti samo neko ko je u Kolu i koga je zadruga primila po svojim pravilima, i to samo u jednoj zadruzi.`,
      },
      {
        id: 114,
        pitanje: `Kako izgleda razmjena preko zadruge?`,
        odgovor: `Doneseš zadruzi dobro, na primjer krompir sa svoje bašte. Zadruga ga prima na raspodjelu u ime i za račun zadrugara i pri prijemu ti prepisuje POEN iz svog zapisa. Taj POEN je tvoj: trošiš ga u zadruzi, kod drugih korisnika, ili ga zadržavaš.

Zadruga dobro izdaje zadrugaru ili drugoj zadruzi, i pri izdavanju se POEN vraća u zapis zadruge. Na isti način zadruga bilježi korištenje svoje opreme, mehanizacije ili zemljišta, usluge i zadatke za zajednicu.

Broj POENA za prijem, izdavanje i rad određuje zadruga, svojim organima i po svojim pravilima. Fondacija taj iznos ne određuje, ne preporučuje i ne odobrava.`,
      },
    ],
  },
  {
    id: "programi",
    naslov: "Programi podrške i zadaci za zajednicu",
    uvod: "Programi podrške i zadaci za zajednicu predviđeni su pravilima, ali još nisu počeli.",
    pitanja: [
      {
        id: 16,
        pitanje: `Šta su programi podrške i koji sve postoje?`,
        odgovor: `Programi podrške su predviđeni za one čije se učešće u zajednici ne vidi kroz pojedinačna davanja i primanja. Još nisu počeli. Predviđena su četiri:

• Podrška majkama i drugim primarnim starateljima djeteta; iznos zavisi od broja i uzrasta djece.

• Podrška starijima, od 50 godina naviše; iznos raste s godinama.

• Podrška studentima, redovno upisanim u visokoškolsku ustanovu.

• Posebna podrška, za ljude u otežanim okolnostima (vidi sljedeće pitanje).

Prijava ide kroz platformu i otvorena je svima koji su u Kolu, i gostu Kola. Dokumenti se ne prilažu: unosiš samo podatke, na primjer datum rođenja djeteta. Da ispunjavaš uslove, potvrđuje član Kola koji te lično zna, odnosno Fondacija. POENI se zatim upisuju sami, dok prijava važi, bez prijavljivanja pojedinačnih aktivnosti.

Uneseni podaci nisu javni, obrađuju se samo uz tvoj pristanak, a pristanak možeš povući kad hoćeš. Iznosi i bliži uslovi su u Pravilniku o programima podrške.`,
      },
      {
        id: 18,
        pitanje: `Šta je Posebna podrška i kako se za nju prijaviti?`,
        odgovor: `Posebna podrška je program za ljude u Kolu koji su u otežanim okolnostima. Dva su osnova.

Prvi je smanjena sposobnost: imaš rješenje nadležnog organa o invaliditetu ili zbog bolesti ne možeš učestvovati, ili si u tome bitno ograničen. Ako je to lice punoljetno i u Kolu, pravo je njegovo; ako nije u Kolu ili je maloljetno, pravo ostvaruje onaj ko se o njemu stara, odnosno roditelj.

Drugi je gubitak doma: u nepogodi, požaru, poplavi ili prinudnoj raseljenosti izgubio si dom ili imovinu potrebnu za život. Taj osnov traje dvanaest mjeseci od događaja.

Pri prijavi se traži samo da rješenje postoji, ne njegov sadržaj, stepen ni dijagnoza. Kod bolesti i gubitka doma dokaz je tvoja izjava, uz potvrdu člana Kola koji te lično zna, odnosno Fondacije.

Ljudi u Kolu vide da primaš Posebnu podršku i koliko, ali ne i po kojem osnovu. Osnov vidiš ti i lice koje u Fondaciji obrađuje prijavu.`,
      },
      {
        id: 20,
        pitanje: `Mogu li istovremeno biti u više programa?`,
        odgovor: `Da, ako ispunjavaš uslove za više programa; na primjer, majka koja studira. Svaki program se prijavljuje posebno.

Programi podrške i zadaci za zajednicu dijele zajednički dnevni okvir, koji zavisi od toga koliko ljudi u zajednici jedni drugima daju i primaju. Kad je toga malo, i iznosi su manji; kad niko ništa ne daje i ne prima, okvira nema.`,
      },
      {
        id: 19,
        pitanje: `Šta su zadaci za zajednicu?`,
        odgovor: `Zadaci za zajednicu su rad od kojeg korist imaju svi, a koji bi inače ostao nevidljiv: volontiranje, briga o starijima, rad u zajedničkim aktivnostima. Još nisu počeli.

Sve ide kroz objavljen zadatak: neko ga objavi, neko ko je u Kolu se prijavi i izvrši ga, izvršenje se potvrdi, i tek tada se upisuju POENI. Na početku zadatke objavljuje i izvršenje potvrđuje Fondacija, a kad zajednica počne odlučivati, i Gornje Kolo i čuvari Kola.

Tarife po satu nema. Uz zadatak stoji predloženi broj POENA, ali koliko će se upisati zavisi od toga koliko je doprinosa tog dana.`,
      },
      {
        id: 64,
        pitanje: `Je li ovo posao? Imam li prihod, ugovor ili zagarantovan mjesečni iznos?`,
        odgovor: `Ne. Zadatke biraš sam, radiš svojim tempom i možeš odustati kad hoćeš.

Iznos nije zagarantovan: predloženi POEN je težina u raspodjeli dnevnog okvira, pa koliko će se upisati zavisi od toga koliko je doprinosa tog dana. Ono što tog dana ne stane u okvir ne prenosi se za sutra.`,
      },
    ],
  },
  {
    id: "porezi-legalnost",
    naslov: "Porez i propisi",
    pitanja: [
      {
        id: 47,
        link: { href: "/pravna-pozicija", label: "Temelji KOLA" },
        pitanje: `Da li je iko od regulatora (NBS, Poreska uprava, Povjerenik) potvrdio da je ovo legalno, ili samo Fondacija tako tvrdi?`,
        odgovor: `Ne. Nijedan organ nije izdao mišljenje o KOLO sistemu i ne tražimo ga unaprijed. Sistem radi ovako: POEN se ne pretvara u dinare, novac ulazi samo u Fondaciju kao donacija na račun, a Fondacija ne drži tuđi novac. Ako organ postavi pitanje, odgovaramo mu i, ako treba, mijenjamo ono što sistem radi.

Za zaštitu ličnih podataka uvijek imaš pravo obratiti se Povjereniku za informacije od javnog značaja i zaštitu podataka o ličnosti.`,
      },
      {
        id: 48,
        pitanje: `Redovno prodajem viškove (med, rakija, zimnica) ili pružam zanatske usluge, treba li mi račun, PDV ili registrovana djelatnost? Ko snosi porez?`,
        odgovor: `KOLO ti ne obračunava porez i ne izdaje račune u tvoje ime. Za robu i usluge koje nudiš važe isti propisi kao i van platforme: ako inače izdaješ račun, izdaješ ga i ovdje. Ako redovno nudiš robu ili uslugu, posavjetuj se s knjigovođom.

Za neka dobra postoje i posebni propisi o proizvodnji, prometu i oglašavanju, naročito za alkoholna pića. Oni važe i ovdje, bez obzira na količinu. O rakiji i vinu postoji posebno pitanje.

Svoje poreske obaveze vodiš sam, kao i van KOLA. Za robu, isporuku i dogovor odgovarate ti i druga strana; Fondacija nije strana u razmjeni.`,
      },
      {
        id: 123,
        pitanje: `Smijem li na Pijaci nuditi domaću rakiju ili vino?`,
        odgovor: `Rakija i vino na Pijaci nisu zabranjeni, ali KOLO ne mijenja nijedan propis koji se na njih odnosi: za alkoholna pića važe isti propisi o proizvodnji, prometu, akcizi i oglašavanju kao i van platforme.

Ko je upisan kao proizvođač, nudi ih kao i bilo gdje drugo: u originalnom pakovanju, s deklaracijom i akciznom markicom. Za rakiju i vino proizvedene za vlastite potrebe propisi ne predviđaju promet, ni u malim količinama.

Oglas kojim nudiš alkoholno piće objavljuje se kao svaki drugi. Kad Fondacija utvrdi da se oglasom nudi alkoholno piće, označi ga i o tome te obavijesti. Takav oglas ne nosi doprinos za prvi oglas, ne računa se u oglase gazdinstva i ne nosi oznaku DOMAĆE. Fondacija ne provjerava da li je ponuđač registrovan; za ono što nudi odgovara onaj ko nudi.

Za svoj slučaj pitaj Poresku upravu, odnosno ministarstvo nadležno za poljoprivredu.`,
      },
      {
        id: 49,
        pitanje: `Utiču li učešće u KOLO sistemu i POEN na moju penziju ili socijalna davanja?`,
        odgovor: `Fondacija ti ne isplaćuje novac i POEN se ne pretvara u dinare. Kako to vidi služba koja ti isplaćuje penziju ili davanje, odlučuje ona; ako nisi siguran, pitaj PIO ili knjigovođu.

Ono što naplaćuješ u dinarima van sistema je tvoja djelatnost.`,
      },
    ],
  },
  {
    id: "zastite",
    naslov: "Zaštite i upravljanje",
    pitanja: [
      {
        id: 26,
        pitanje: `Ko kontroliše KOLO?`,
        odgovor: `Sada sve odluke donosi KOLO Fondacija, preko Upravnog odbora. Kad ukupan zapisani doprinos dostigne 1.000.000 POENA, uključuje se Gornje Kolo, u kojem glasaju čuvari Kola. Od tada Upravni odbor njegove odluke o pravilima usvaja i provodi. Odbiti ih može samo ako su protivne zakonu ili Statutu ili izlaze iz nadležnosti Gornjeg Kola, i to javno i s obrazloženjem. O dinarskim sredstvima Gornje Kolo daje preporuke, na koje Upravni odbor odgovara s obrazloženjem.`,
      },
      {
        id: 27,
        pitanje: `Šta sprječava zloupotrebu od strane admina ili osnivača?`,
        odgovor: `Nekoliko stvari, koje rade zajedno.

Niko ne može stvoriti POEN ni iz čega: svaki upis ima isti takav minus u zapisu Protokola, pa je zbir svih zapisa uvijek nula.

Protokol ne odlučuje po nahođenju. Sve upisuje po unaprijed objavljenim pravilima, a kod je javan i svako ga može provjeriti.

Historija se ne prepravlja: svaka ispravka ide novim zapisom, i to vide ljudi u Kolu.

Kad se uključi Gornje Kolo, o pravilima odlučuju čuvari Kola, a Upravni odbor njihove odluke provodi.`,
      },
      {
        id: 28,
        pitanje: `Šta je Gornje Kolo i kad se uključuje?`,
        odgovor: `Gornje Kolo je tijelo u kojem čuvari Kola odlučuju o pravilima sistema. Ne bira se: čuvar Kola u njega ulazi kad aktivira ZRNO, a izlazi kad mu nijedno ZRNO više nije aktivno.

Uključuje se samo, kad ukupan zapisani doprinos dostigne 1.000.000 POENA. Do tada odluke donosi Fondacija. Nakon toga o izmjenama pravila i o programima odlučuje Gornje Kolo, a Upravni odbor njegove odluke provodi.

Glasa se po kvadratnom korijenu: glasova imaš koliko je kvadratni korijen tvojih aktivnih ZRNA, pa 100 ZRNA daje 10 glasova, a 10.000 ZRNA 100. Tako odluku prije nosi širina učešća nego gomilanje.

Prijedlog može podnijeti svako ko je u Kolu. O njemu se glasa ako ga podrži bar jedan čuvar Kola; Fondacija ne odlučuje o tome da li će se glasati.`,
      },
    ],
  },
  {
    id: "sporovi",
    naslov: "Sporovi i kršenje pravila",
    pitanja: [
      {
        id: 32,
        pitanje: `Šta se dešava kad se neko ne pridržava pravila?`,
        odgovor: `Sistem ima trajno pamćenje: svaki prepis ostaje zabilježen pod nadimkom i vidljiv ljudima u Kolu, pa loše ponašanje ostaje vidljivo.

Fondacija može privremeno suspendovati nalog (najviše 30 dana, uz pravo korisnika da bude obaviješten o razlozima i da se izjasni) ili pri težoj povredi pravila isključiti korisnika.

Isključeni korisnik gubi pristup, POEN i ZRNO se otpisuju Protokolu, lični podaci se brišu, a nadimak se zamjenjuje neutralnom oznakom.`,
      },
      {
        id: 33,
        pitanje: `Mogu li podnijeti prigovor na odluku Fondacije?`,
        odgovor: `Da. Prigovor sa svog profila može podnijeti svaki korisnik, i prije ulaska u Kolo: na prepis povodom razmjene, na dio iz zajedničke nabavke, na vaučer, na odluku o ulasku u Kolo, na suspenziju i isključenje, na odluku o programu, na odluku o gazdinstvu, njegovom prestanku i otpisu, na uklonjen oglas, na netačan podatak o sebi i na svaku drugu odluku Fondacije koja se na njega odnosi.

Fondacija mora riješiti prigovor u roku od 30 dana, s obrazloženjem.

Istovremeno možeš imati najviše tri otvorena prigovora iste vrste.`,
      },
    ],
  },
  {
    id: "privatnost-izlazak",
    naslov: "Privatnost i izlazak",
    pitanja: [
      {
        id: 34,
        pitanje: `Ko sve vidi moj nadimak i prepise?`,
        odgovor: `Zavisi od toga ko gleda.

Posjetilac bez naloga vidi zbirne brojeve sistema i oglase na Pijaci, bez pojedinačnih prepisa.

Kandidat Kola vidi iznose i vrijeme prepisa, bez nadimaka strana i bez stanja. Tuđi profil vidi sužen: nadimak, sliku, mjesto ako je prikazano, status, oglase i broj preporuka.

Ko je u Kolu, vidi nadimke, sve prepise s nadimcima strana, stanja i profile.

Listu donacija kandidati Kola i ljudi u Kolu vide isto: ime javnog donatora, iznos i datum, bez nadimka.

Oglas na Pijaci (opis, iznos u POENIMA, mjesto, nadimak) vidi svako. Kontakt i vezu s historijom vide samo ljudi u Kolu.`,
      },
      {
        id: 121,
        pitanje: `Ko vidi moj broj kad zatražim da me neko nazove?`,
        odgovor: `Spisak vide samo članovi Kola. Ime i broj otvara jedan član Kola, klikom, najduže na deset minuta, i dok su kod njega otvoreni, drugi ih ne vidi. Fondacija bilježi ko je tvoje podatke otvorio. Taj zapis vidi samo Fondacija, ne izvozi se kroz platformu, a ti ga dobijaš na zahtjev na privatnost@ekolo.rs. Zahtjev, ime i broj sa spiska brišu se kad uđeš u Kolo, kad povučeš pristanak ili kad ugasiš nalog.`,
      },
      {
        id: 56,
        pitanje: `Može li me neko prepoznati po iznosima i vremenima prepisa?`,
        odgovor: `Može. Nadimak te ne čini nevidljivim: iznosi, vrijeme i učestalost prepisa mogu posredno pokazati ko si, naročito u maloj sredini gdje se ljudi poznaju. Zapis pod nadimkom je ugrađen u sistem i ne može se isključiti.

Šta te štiti: tvoje ime ne stoji ni u jednom zapisu POENA. Posjetilac bez naloga vidi samo zbirne brojeve, a pojedinačne prepise s nadimcima vide tek ljudi u Kolu. E-mail i mreža potvrda nikada nisu javni.

Na tebi je da nadimak ne sadrži podatke koji bi te odali.`,
      },
      {
        id: 35,
        pitanje: `Kako je zaštićena moja privatnost?`,
        odgovor: `Prikupljamo samo podatke koji su neophodni za rad; to je jedan od temelja KOLA. U Kolo ulaziš preko čovjeka koji te zna, bez dokumenata, a platforma bilježi samo da je potvrda data.

Fondacija ne prodaje podatke i ne dijeli ih s trećima za njihove svrhe. Obrađuju ih samo pružaoci infrastrukture u njeno ime, navedeni u Politici privatnosti, a nadležnim organima se dostavljaju samo kad zakon nalaže.

Svoje podatke možeš preuzeti kad hoćeš. Brisanjem naloga brišu se lični podaci, a brojčana historija ostaje pod neutralnom oznakom.`,
      },
      {
        id: 78,
        pitanje: `Gdje se nalaze serveri i prelaze li moji podaci granicu Srbije?`,
        odgovor: `Aplikacija i baza podataka su u Evropskoj uniji, u Frankfurtu. Evropska unija je na listi država koje obezbjeđuju primjeren nivo zaštite podataka.

Pružaoci te infrastrukture imaju sjedište u Sjedinjenim Američkim Državama, pa je odatle moguć pristup radi podrške i održavanja. U Sjedinjenim Američkim Državama se obrađuju slike koje postavljaš, e-mailovi koje platforma šalje i, samo uz tvoj pristanak, podaci o posjećenosti. Spisak obrađivača je u Politici privatnosti.

Tvoja prava (uvid, ispravka, brisanje, prenosivost i pritužba Povjereniku) ista su gdje god da su serveri.`,
      },
      {
        id: 36,
        pitanje: `Kako izlazim iz sistema?`,
        odgovor: `Nalog brišeš kad hoćeš, iz postavki profila. Prije toga možeš prepisati svoje POENE nekome drugom. Sve ZRNO se pri brisanju otpisuje, a POENI koji ostanu se poništavaju.

Lični podaci se brišu: e-mail, ime i prezime, sve što si sam unio i oglasi. Nadimak se zamjenjuje neutralnom oznakom, a brojčana historija prepisa ostaje, da bi zbir u evidenciji ostao tačan. Fondacija zadržava unutrašnju oznaku naloga, pa ti zapisi i dalje jesu podaci o ličnosti.

Kod i sadržaj koje si objavio pod otvorenim licencama i dalje nose tvoje autorstvo.`,
      },
      {
        id: 37,
        pitanje: `Šta s POENOM u slučaju smrti, može li se naslijediti?`,
        odgovor: `Ne. Pri smrti korisnika nalog se gasi, a POEN i ZRNO se otpisuju Protokolu; ne nasljeđuju se.`,
      },
    ],
  },
  {
    id: "tehnika",
    naslov: "Tehnika i otvoreni kod",
    pitanja: [
      {
        id: 71,
        pitanje: `Kakav je sigurnosni model? Je li to blockchain?`,
        odgovor: `Nije blockchain. Evidenciju vodi Protokol, na infrastrukturi koju drži Fondacija. Odlučivanje se vremenom prenosi s osnivača na zajednicu, ali evidencija ostaje na jednom mjestu.

POEN se ne može iskovati: svaki upisani POEN ima isti takav minus u zapisu Protokola, a redovne automatske provjere potvrđuju da je zbir svih zapisa nula. Ni admin ne može nekome ručno dodati POENE mimo objavljenih pravila.

Historija se ne prepravlja: ispravke idu novim zapisom u suprotnom smjeru, a administratorske radnje se bilježe.

To je pravilo ugrađeno u softver, a ne kriptografska garancija kakvu daje javni blockchain. Zato su tu i šifrovanje podataka, redovne kopije na odvojenim mjestima i otvoreni kod koji svako može pregledati.`,
      },
      {
        id: 80,
        pitanje: `Gdje je javni kod i mogu li ga sam pokrenuti?`,
        odgovor: `Cijeli izvorni kod je javan na GitHub-u: https://github.com/alvaserbia-prog/kolo-platform-izvor

Možeš ga pregledati, preuzeti i pokrenuti vlastitu kopiju. Licenca AGPL-3.0 to dozvoljava uz jedan uslov: ako svoju kopiju pustiš kao javni servis, moraš i sam objaviti svoj kod, sa svim izmjenama, pod istom licencom. Uputstva za pokretanje su u fajlovima README i .env.example.

Doprinosi kodu se primaju uz potpis o porijeklu doprinosa, opisan u fajlu CONTRIBUTING. POENI za takav rad upisivat će se kroz zadatke za zajednicu, kad oni počnu.

Dokumentacija i tekstovi su pod licencom CC BY-SA 4.0.`,
      },
    ],
  },
];
