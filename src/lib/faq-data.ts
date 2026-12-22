export type FaqPitanje = {
  id: number;
  pitanje: string;
  odgovor: string;
  /** Neobavezan link ispod odgovora — za pitanja na koja postoji stranica sa
   *  punim odgovorom (npr. „piramida ili kripto?“ → /pravna-pozicija).
   *  Odgovori se iscrtavaju kao čist tekst, bez markdown-a i bez HTML-a, pa
   *  link ne može da stoji u samom tekstu — otud zasebno polje. */
  link?: { href: string; label: string };
};

export type FaqSekcija = {
  id: string;
  naslov: string;
  /** Neobavezna uvodna rečenica ispod naslova sekcije (npr. da nešto još nije
   *  počelo). Prevodi je nose kad se prevode; bez nje se sekcija prikazuje kao i pre. */
  uvod?: string;
  pitanja: FaqPitanje[];
};

export const FAQ_SEKCIJE: FaqSekcija[] = [
  {
    id: "pocetnici",
    naslov: "Za početnike",
    pitanja: [
      {
        id: 42,
        pitanje: `Ne poznajem nikoga u Kolu, može li me iko uvesti?`,
        odgovor: `Može. Izaberi „Želim da me neko nazove“. Ostaviš mesto, par reči o sebi, kada si dostupan i broj telefona. Pozvaće te član Kola, najkasnije za sedam dana. Ako posle razgovora proceni da za tebe može da odgovara, uvodi te u Kolo i postaješ gost Kola. Razgovor ga na to ne obavezuje.

Poznanstvo često nastane i u samom Kolu: kad nekome nešto daš ili od njega primiš uživo, ta osoba te upozna i može da te potvrdi. Potvrda može i na daljinu, ako te onaj ko potvrđuje zaista poznaje.

Ko vidi tvoj broj, piše u odeljku „Privatnost i izlazak“.`,
      },
      {
        id: 43,
        pitanje: `Da li je zaista besplatno, moram li da uplatim ili doniram?`,
        odgovor: `Besplatno je. Nema pretplate, provizije ni plaćenih funkcija, a u Kolo te ne uvodi uplata nego čovek.

Donacije još nisu počele, a kad počnu, biće dobrovoljne i neće biti uslov ni za šta. POENI ti se upisuju i bez ijednog dinara: za prvi oglas, kad uđeš u Kolo ili nekoga uvedeš, a prepiše ti ih i onaj kome nešto daš.`,
      },
      {
        id: 44,
        pitanje: `Koji je moj prvi korak i kako dolazim do POENA?`,
        odgovor: `Prvi korak je prvi oglas: objavi ono što imaš ili umeš, i pre nego što uđeš u Kolo. Oglas mora imati naslov, opis, fotografiju, kategoriju i mesto. Kad Fondacija odobri tvoj prvi oglas kojim nešto nudiš, upisuje ti se 1.000 POENA, jednom po nalogu.

Drugi korak je ulazak u Kolo. Tebi i onome ko te je potvrdio ili uveo upisuje se po 1.000 POENA, čim ostvariš prvi doprinos, na primer taj oglas.

Posle toga POENE dobijaš kad nekome nešto daš ili uradiš, jer ti ih on prepiše, i kad nekoga uvedeš ili potvrdiš: po 1.000 POENA tebi i njemu, kad on ostvari prvi doprinos. Zadaci za zajednicu i programi podrške još nisu počeli.`,
      },
      {
        id: 45,
        pitanje: `Koliko vremena mi oduzima, moram li biti stalno aktivan?`,
        odgovor: `Ne moraš. Ne postoji minimum prijavljivanja, doprinosa ni razmene koji bi morao da ispuniš da bi zadržao nalog.

Uključuješ se koliko želiš i kada želiš. Zadaci za zajednicu, razmena na Pijaci i upis ZRNA su mogućnosti, a ne dužnosti. Nema minimalnog trajanja ni otkaznog roka.

Kad pauziraš, tvoj zapis te čeka. POEN ti ne ističe, ostaje u tvom zapisu dok ga ne prepišeš drugome ili dok ne zatvoriš nalog.

Iz sistema izlaziš u svakom trenutku, iz podešavanja profila.`,
      },
      {
        id: 46,
        pitanje: `Šta je nadimak, moram li otkriti pravo ime ili poslati ličnu kartu?`,
        odgovor: `Nadimak je ime koje sam biraš i pod kojim te drugi vide. Bolje je da ne sadrži tvoje pravo ime: u maloj sredini nadimak, mesto i ono što nudiš mogu otkriti ko si.

Pri registraciji tražimo samo nadimak, imejl i lozinku. Ne tražimo JMBG, ličnu kartu ni fotografiju, ni tada ni pri ulasku u Kolo: da si stvaran, potvrđuje čovek koji te zna.

Ime i prezime traže se samo za pet stvari: gazdinstvo, javnu donaciju, zadrugu, prijavu pokroviteljstva i poziv telefonom. Drugima se prikazuju samo ako uključiš prikaz imena. Ime i broj telefona možeš sam da pokažeš ljudima u Kolu i da to povučeš kad hoćeš. Bez njih gubiš samo lakši dogovor. Imejl adresa nikada nije javno vidljiva.`,
      },
      {
        id: 76,
        pitanje: `Kako da prepoznam prevaru, šta KOLO nikad neće tražiti od mene?`,
        odgovor: `Ako neko traži nešto sa ovog spiska, to nije Fondacija, to je neko ko se predstavlja kao Fondacija.

Nikad ne tražimo novac za pristup. Registracija i korišćenje su besplatni. Donacija i pokroviteljstvo su dobrovoljni i uplaćuju se isključivo preko zvaničnih kanala na ekolo.rs, nikad na privatni račun i nikad na osnovu poruke koja te požuruje.

Nikad ne tražimo lozinku, PIN ni broj platne kartice. Niko iz Fondacije neće od tebe zatražiti lozinku ni kod iz poruke. Lozinku unosi samo na ekolo.rs, nikad na stranici do koje si došao preko linka iz poruke ili mejla.

Za registraciju i za ulazak u Kolo ne tražimo dokumente. Ni JMBG, ni sliku lične karte ili pasoša. Ulazak u Kolo počiva na poznanstvu, a ne na ispravama.

POEN se ne unovčava. Ne menja se za dinare, ne preprodaje se i Fondacija ga ne otkupljuje. Svaka ponuda koja obećava zaradu, povraćaj novca ili pretvaranje POENA u dinare je pokušaj prevare, ma ko ti je poslao.

Na Pijaci prepiši POEN tek kad primiš robu ili uslugu. Ako te neko požuruje da prepišeš unapred, odustani od razmene.

Ako naiđeš na bilo šta od ovoga: ne deli podatke, ne klikći na link i piši nam na kontakt@ekolo.rs.`,
      },
      {
        id: 82,
        pitanje: `Razmenjujem sa nekim ko još nije u Kolu, koliki je rizik?`,
        odgovor: `Rizik snosiš ti: ako prepišeš POENE, a ne dobiješ ono što je dogovoreno, prepis se ne poništava sam. Zato POENE prepiši tek kad primiš robu ili uslugu.

Šta znače oznake. Člana Kola je potvrdio neko ko ga lično zna. Gost Kola je uveden u Kolo, ali ga član Kola koji ga lično zna još nije potvrdio. Za obojicu neko odgovara: onaj ko ih je potvrdio, odnosno uveo. Kandidat Kola još nije u Kolu i njegov oglas to pokazuje oznakom.

Ako razmena propadne, sa svog profila možeš da podneseš prigovor Fondaciji, u roku od 30 dana od prepisa. Druga strana ima sedam dana da se izjasni, pa Fondacija odlučuje, uz obrazloženje. Ako poništi prepis, vraća ti se ceo iznos.

Najbolje je da se nađete uživo. Tako je rizik manji, a nastaje i poznanstvo iz kog može doći ulazak u Kolo.`,
      },
    ],
  },
  {
    id: "ukljucivanje",
    naslov: "Ulazak u Kolo",
    pitanja: [
      {
        id: 7,
        pitanje: `Kako ulazim u Kolo i šta time dobijam?`,
        odgovor: `U Kolo te uvodi neko ko je već u njemu. Ako te potvrdi član Kola koji te lično zna, postaješ član Kola. Ako te uvede član Kola posle razgovora telefonom ili gost Kola koji te zna, postaješ gost Kola. U oba slučaja pokažeš ili izdiktiraš svoj kod. Dokumenti se ne traže.

Šta možeš i pre ulaska: objavljuješ oglase, koliko hoćeš, odgovaraš onima koji ti se jave, prepisuješ i primaš POENE, uzimaš vaučere i sam pišeš oglašivačima, do tri nova razgovora dnevno. Dok nisi u Kolu, tvoj oglas nosi oznaku da još nisi u lancu poznanstava.

Šta dobijaš ulaskom: kontakt telefon sa oglasa, razgovor bez dnevnog ograničenja i pun pregled zapisa, sa nadimcima. Tebi i onome ko te je uveo upisuje se po 1.000 POENA, čim ostvariš prvi doprinos. Kad počnu, ulazak otvara i programe podrške, zadruge, nabavke i ZRNO.

Gosta Kola kasnije potvrđuje član Kola koji ga lično zna. Član Kola, za razliku od gosta, potvrđuje druge za članove.`,
      },
      {
        id: 125,
        pitanje: `Kako da nekome pošaljem pozivnicu?`,
        odgovor: `Pozivnicu šalje svako ko je u Kolu. U meniju ili na Početnoj pritisni „Pozovi u Kolo“ i pošalji pozivnicu onako kako se inače čujete: Viberom, porukom, imejlom. Kad ta osoba otvori nalog i označi da te poznaje, pojaviće se na tvojoj strani Poznanstva, a ti je tada uvodiš u Kolo. Šalji je samo ljudima koje lično znaš, jer za svakoga koga uvedeš odgovaraš ti.`,
      },
      {
        id: 126,
        pitanje: `Dobio sam pozivnicu. Šta dalje?`,
        odgovor: `Otvori nalog preko linka iz pozivnice i označi da poznaješ osobu koja te poziva. Kad i ona označi isto, u Kolu si. Ako je ne poznaješ, pritisni „Ne poznajem ovu osobu“. U Kolo tada ulaziš tako što ostaviš broj, pa te nazove član Kola.`,
      },
      {
        id: 118,
        pitanje: `Koliko ljudi mogu da potvrdim ili uvedem?`,
        odgovor: `Broj nije ograničen, ograničen je tempo: najviše pet potvrda u 24 časa. Broje se sve tvoje potvrde i uvođenja, i one sa spiska povezanih. Svaka prestaje da se broji 24 časa pošto je data, pa tek tada možeš sledeću. Uz treću, četvrtu i petu stiže upozorenje. Sve ostalo radi kao i inače. Ako uvodiš više ljudi, rasporedi potvrde kroz nekoliko dana.`,
      },
      {
        id: 119,
        pitanje: `Šta ako onaj ko me je potvrdio ode, ili se utvrdi da je potvrda lažna?`,
        odgovor: `Ako onaj ko te je potvrdio ili uveo ugasi nalog, tvoj položaj i POEN ostaju. Poništava ih samo utvrđena lažnost, a ona se ceni po čoveku i ne prenosi se na one koje je taj čovek potvrdio.

Kome se poništi ulazak u Kolo, postaje kandidat Kola: nalog ostaje, a u Kolo ga ponovo može uvesti ili potvrditi neko ko ga lično zna. Kome se poništi samo potvrda, ostaje gost Kola.

Ko potvrdi ili uvede nekoga ko nije stvarna osoba, gubi tih 1.000 POENA, i kad ih je već potrošio, pa mu zapis ide u minus. Lažna potvrda je teža povreda Uslova korišćenja i po pravilu povlači isključenje.`,
      },
      {
        id: 8,
        pitanje: `Živim van Srbije, mogu li da učestvujem?`,
        odgovor: `Možeš. Državljanstvo se ne pita, a dokumenti se ne traže. Gde živiš, zna se po mestu koje upišeš u nalog.

Ko živi van Srbije otvara nalog, objavljuje oglase, daje i prima, piše drugima i ulazi u Kolo kao i svi ostali: uvodi ga neko ko ga poznaje, a taj može biti bilo gde. Ko živi u Bosni i Hercegovini može da prijavi i gazdinstvo.

Za sada im nisu otvoreni donacije, vaučeri, pokroviteljstvo, nabavke, zadaci za zajednicu, zadruge i programi podrške.

Akti su doneti na srpskom i ta verzija je merodavna; prevodi su pomoć čitaocu.`,
      },
      {
        id: 9,
        pitanje: `Mogu li imati više naloga ili više nadimaka?`,
        odgovor: `Ne. Pravilo je jedan čovek, jedan nalog, i to je uslov korišćenja. Ko otvori drugi nalog, može biti isključen.

Drugi nalog nema ni svrhe: u Kolo ga mora uvesti čovek koji tvrdi da te poznaje i koji za netačnu tvrdnju odgovara.

Nadimak je jedan. Kako se menja, piše u pitanju „Mogu li da promenim nadimak?“.`,
      },
      {
        id: 124,
        pitanje: `Mogu li deca da imaju nalog?`,
        odgovor: `Ne. Nalog otvara samo punoletna osoba: pri registraciji potvrđuješ da imaš najmanje 18 godina. Uzrast ne proveravamo, ali nalog za koji se utvrdi da ga je otvorilo maloletno lice gasimo; to nije isključenje, pa nalog može ponovo da se otvori posle osamnaestog rođendana.

Ono što je dečje (odeću, knjige, igračke) nudi i traži roditelj, sa svog naloga.`,
      },
      {
        id: 10,
        pitanje: `Mogu li da promenim nadimak?`,
        odgovor: `Možeš, najviše jednom u trideset dana. Promena važi odmah: ceo nalog, sa istorijom, drugi vide pod novim nadimkom, a stari se više ne vidi.

Nadimak sme da sadrži latinična slova, cifre i znake _ . - bez razmaka i bez slova č, ć, š, ž i đ. Ranije podeljene veze ka tvom profilu rade i dalje, a napušten nadimak ne može da uzme niko drugi.`,
      },
    ],
  },
  {
    id: "pijaca-donacije",
    naslov: "Pijaca",
    pitanja: [
      {
        id: 39,
        pitanje: `Da li je razmena na Pijaci prodaja?`,
        odgovor: `Razmena je dogovor dve strane: jedan daje robu ili uslugu, drugi mu prepiše POEN onoliko koliko je oglašivač tražio.

Ako kroz Pijacu obavljaš delatnost, tvoje poreske obaveze su iste kao i van nje.`,
      },
      {
        id: 60,
        pitanje: `Kako da odredim iznos u oglasu?`,
        odgovor: `Iznos u POENIMA određuješ sam. Niko ga ne propisuje i ne ograničava. Mnogi polaze od cene koju to ionako ima u dinarima.

Traži se samo poštenje: tačan opis, stvarna količina i svi uslovi. Lažan ili obmanjujuć opis nije dozvoljen. Isporuku, rok i dodatne uslove dogovaraš sa drugom stranom.`,
      },
      {
        id: 41,
        pitanje: `Da li je moj oglas na Pijaci javno vidljiv?`,
        odgovor: `Da. Sadržaj oglasa (opis, iznos u POENIMA, lokacija i tvoj nadimak) vidljiv je svim posetiocima, uključujući neregistrovane, da bi razmena bila dostupna i laka za pronalaženje. Dok nisi u Kolu, oglas nosi i vidljivu oznaku da oglašivač još nije u lancu poznanstava.

Šta nije javno: tvoj kontakt telefon vide samo ljudi u Kolu. Da ti piše povodom oglasa može svako ko ima nalog, a ko još nije u Kolu do tri nova razgovora dnevno. Neregistrovanima tvoj nadimak na oglasu ne vodi ka profilu, a korisnicima vodi samo do suženog profila, bez istorije prepisa.`,
      },
      {
        id: 31,
        pitanje: `Ko odgovara ako razmena ne uspe i kako se rešavaju sporovi?`,
        odgovor: `Za robu, isporuku i dogovor odgovarate vas dvoje; Fondacija nije strana u razmeni. Zato pre razmene dogovorite stanje robe, rok i šta ako nešto ne valja.

Ako nešto pođe naopako, prvo pokušajte da rešite među sobom. Ako se dogovorite da se nešto vrati, POENI se vraćaju novim prepisom u suprotnom smeru. Za sada možeš da zatražiš i dobrovoljno posredovanje Fondacije, koje ne obavezuje.

Sa svog profila možeš da podneseš prigovor Fondaciji, u roku od 30 dana od prepisa. To nije posredovanje nego odluka o zapisu: ako Fondacija poništi prepis, POENI ti se vraćaju u celini. Spor koji ne rešite dogovorom rešava sud.`,
      },
    ],
  },
  {
    id: "poen-zrno",
    naslov: "POEN i ZRNO",
    pitanja: [
      {
        id: 1,
        pitanje: `Šta je POEN i ima li vrednost u dinarima?`,
        odgovor: `POEN je zapis o tome koliko si dao i koliko primio. Postoji samo u evidenciji Protokola i ne može se izneti iz sistema.

Vrednost u dinarima nema. Iznos u oglasu određuješ sam, a većina ljudi pođe od cene koju to ionako ima. Fondacija računa u dinarima samo kad upisuje POENE za donaciju ili pokroviteljstvo, po pravilu jedan dinar, jedan POEN. Obrnuto ne važi: POEN se ne pretvara u dinare, a Fondacija ga ne otkupljuje i ne garantuje mu vrednost.`,
      },
      {
        id: 2,
        pitanje: `Mogu li unovčiti POEN ili ga prodati za novac?`,
        odgovor: `Ne. POEN ne možeš zameniti za dinare, stranu valutu ni bilo koje drugo sredstvo plaćanja. Fondacija ga ne otkupljuje i ne menja.

Ono što možeš: prepisati ga drugome za ono što ti je dao, robu, uslugu ili znanje (i na Pijaci), ili njime upisati ZRNO.

Prodaja POENA za novac zabranjena je Uslovima korišćenja i povlači suspenziju ili isključenje. Fondacija u takvim zamenama ne posreduje i za njih ne odgovara, a svaki prepis ostaje trajno zabeležen u evidenciji.`,
      },
      {
        id: 3,
        pitanje: `Da li POEN ističe?`,
        odgovor: `Ne. POEN ostaje u tvom zapisu dok ga ne prepišeš drugom korisniku ili dok ne obrišeš nalog.

Rok trajanja nije isključen zauvek: mehanizam „starenja“ POENA, koji bi podsticao cirkulaciju umesto gomilanja, bio bi suštinska izmena sistema. O tome bi odlučivalo Gornje Kolo glasanjem. Fondacija to ne može uvesti sama.`,
      },
      {
        id: 4,
        pitanje: `Šta je ZRNO i čemu služi?`,
        odgovor: `ZRNO je zapis u evidenciji Protokola, odvojen od POENA: jedan od ukupno 1.000.000, koji upisuješ POENOM po obračunskom koeficijentu. Aktivirano ZRNO daje glas u odlukama o pravilima sistema, a slobodno možeš da otpišeš, i tada ti se po koeficijentu upisuju POENI. Uključuje se kad ukupan zapisan doprinos dostigne 1.000.000 POENA.

ZRNO upisuje ko je u Kolu. Član Kola upisom postaje čuvar Kola. Gost Kola može da ga upiše, ali ostaje gost i ne aktivira ga dok ga ne potvrdi član Kola.

Glas daje samo aktivno ZRNO. Glasova imaš koliko je kvadratni koren tvojih aktivnih ZRNA: ko ima sto puta više ZRNA, ima deset puta više glasova. Tako niko ne može da preuzme odlučivanje gomilanjem. Glas možeš da prepustiš samo drugom čuvaru Kola.

Otpis ne vraća isti broj POENA, i to ti kažemo otvoreno: koeficijent se do tada mogao promeniti, u oba smera. Tvoj sopstveni upis i otpis ga ne pomeraju. Zato ZRNO ne upisuješ da bi dobio više POENA, nego zato što hoćeš glas u odlukama.

ZRNO se ne prepisuje drugome, ne nasleđuje se i niko ti po njemu ništa ne isplaćuje.`,
      },
      {
        id: 40,
        link: { href: "/pravna-pozicija", label: "Temelji KOLA" },
        pitanje: `Da li je ovo neka piramida ili kripto?`,
        odgovor: `Nije ni jedno ni drugo.

Zašto nije piramida. Piramidalna šema radi tako što pridošlice plaćaju da bi raniji zaradili. Ovde se ulaz ne plaća, POEN se ne pretvara u dinare i ne postoji nivo ispod tebe: ništa ne teče naviše. Kad nekoga potvrdiš ili uvedeš u Kolo, upiše se po 1.000 POENA i tebi i njemu, jednokratno i isto za oboje. Od svega što ta osoba kasnije radi ti nemaš ništa; provizije od tuđih doprinosa nema.

Zašto nije kripto. Kriptovaluta postoji na blokčejn mreži, ima tržišnu cenu i kupuje se i prodaje na berzi. POEN je zapis u evidenciji koju vodi Fondacija, ne token na berzi. Fondacija ga ne prodaje, a u dinare se ne pretvara.

Odakle POEN dolazi. Niko ne može sam sebi upisati POEN. Nastaje jedino tako što ga Protokol upiše po unapred zapisanom pravilu, i svaki upisani POEN ima isti takav minus u evidenciji Protokola. Zato je količina POENA u opticaju uvek tačno jednaka zbiru zabeleženih doprinosa. Ništa ne nastaje ni iz čega.

POEN je zapis o tome koliko si dao i koliko primio, bliži knjigovodstvenoj stavci nego novcu. Vrednost je u ljudima koji jedni drugima pomažu, ne u spekulaciji.`,
      },
      {
        id: 51,
        pitanje: `Šta ako sistem propadne ili Fondacija prestane sa radom, gubim li sve?`,
        odgovor: `Da budemo otvoreni: ako sistem jednog dana stane, tvoj zapis prestaje da vredi kao mogućnost razmene. To jeste gubitak. Ali nije novčani gubitak, i evo zašto.

Fondacija ti nije dužna novac, ni dok sistem radi ni ako prestane, jer se POEN ne pretvara u dinare.

Ono što si već razmenio ostaje tvoje. Sve što je prešlo iz ruke u ruku dogodilo se stvarno i to niko ne poništava. Isto važi i za ljude koje si upoznao.

Fondacijom se niko ne može okoristiti. Po Statutu, u slučaju prestanka rada preostala imovina ne pripada osnivačima ni bilo kome privatno, nego se predaje drugoj fondaciji, zadužbini ili udruženju sa istim ili sličnim ciljevima, sa prednošću za one koji rade u duhu solidarne ekonomije. Niko se ne može obogatiti gašenjem sistema.

Sistem može da nastavi i bez nas. Kod na kome KOLO radi je javan i objavljen na GitHub-u, svako ga može uzeti, pokrenuti i nastaviti. Softver je pod licencom AGPL-3.0, a sadržaj pod CC BY-SA. Ako konkretna organizacija nestane, alat i znanje ostaju. Zajedničko dobro ne prestaje gašenjem jedne organizacije.`,
      },
      {
        id: 54,
        pitanje: `Osnivački kanal upisuje do 2.400.000 POENA „osnivačima“, nije li to vrh koji sebi upiše novac?`,
        odgovor: `Ne. Osnivački kanal beleži u POENIMA rad obavljen pre nego što je platforma postojala: projektovanje sistema, pisanje pravila, pravnu i organizacionu pripremu, kao i troškove koje su osnivači snosili lično. Tada nije bilo gde da se zabeleži, pa se beleži naknadno. Troškovi im se ne vraćaju: nisu dobili nazad ni dinar, nego zapis u istoj evidenciji kao i svi drugi.

Osnivača je pet i taj krug se ne može proširiti.

Upis ide postepeno: jedan korak od 24.000 POENA upisuje se tek kad ukupan broj POENA u sistemu poraste za narednih 100.000. Kad kanal dostigne 2.400.000, trajno se zatvara, a udeo osnivača odatle samo pada.

Veći zapis ne daje srazmerno veću moć, jer se u Gornjem Kolu glasa po kvadratnom korenu.

Ukupan upisan iznos, broj koraka i preostalo do granice stoje na strani „Osnivački doprinos“. Udele po osnivaču, uz nadimke, vide ljudi u Kolu.`,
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
        pitanje: `Šta su pokrovitelji i koja je razlika u odnosu na donaciju?`,
        odgovor: `Pokrovitelji su firme, preduzetnici, udruženja i nosioci registrovanih poljoprivrednih gazdinstava koji podržavaju rad Fondacije. Za sada dobrima; pokroviteljstvo u novcu još nije počelo.

Pokrovitelj nema nalog. POENI se upisuju onome ko je pokrovitelja upisao i podneo prijavu, a taj mora biti u Kolu. Za svaki dinar vrednosti dobara upisuje se jedan POEN; izuzetak je hrana, kod koje koeficijent zavisi od načina proizvodnje. Najmanja prijava je 10.000 dinara.

Svi pokrovitelji su javno prikazani na strani „Pokrovitelji“. Poreze i knjiženje pokrovitelj vodi sam, a sa platforme preuzima potvrdu o predaji.`,
      },
    ],
  },
  {
    id: "gazdinstva",
    naslov: "Gazdinstva",
    pitanja: [
      {
        id: 103,
        pitanje: `Šta je gazdinstvo u KOLO sistemu i zašto je važno?`,
        odgovor: `Najvažnije što se u zajednici razmenjuje je hrana. Svaki kilogram krompira, litar mleka ili tegla meda uzeti od domaćeg proizvođača ostaju među nama, zajedno sa radom koji je u njih uložen i poverenjem između onoga ko proizvodi i onoga ko jede.

Gazdinstvo je domaćinstvo koje proizvodi hranu ili poljoprivredne proizvode i nudi ih na Pijaci. Gazdinstvo nije korisnik sistema i nema svoj zapis u Protokolu: njegovi članovi učestvuju svaki sa svog naloga, a doprinos gazdinstva upisuje se u lični zapis svakog člana.

Odobrena gazdinstva su prikazana na mapi domaćih proizvođača, pa svako može da vidi ko u njegovom mestu ili okolini proizvodi hranu i šta nudi.`,
        link: { href: "/gazdinstva", label: "Mapa domaćih proizvođača" },
      },
      {
        id: 104,
        pitanje: `Da li moram da budem upisan u Registar poljoprivrednih gazdinstava?`,
        odgovor: `Ne. Ako imaš baštu, voćnjak, kokoške, košnice ili praviš domaću hranu i nudiš je drugima, gazdinstvo možeš da prijaviš i kad nije upisano u registar. Uslovi su isti za upisano i neupisano gazdinstvo.

Ako je upisano, u prijavu upisuješ broj poljoprivrednog gazdinstva (BPG). Izvod iz registra se ne prilaže, a BPG se drugima ne prikazuje.`,
      },
      {
        id: 105,
        pitanje: `Kako se prijavljuje gazdinstvo i koliko košta?`,
        odgovor: `Gazdinstvo može da prijavi svaki punoletan korisnik. Prijava je besplatna i radi se sa ličnog naloga: Gazdinstva → Prijavi gazdinstvo.

U prijavu upisuješ naziv gazdinstva, BPG ili oznaku da gazdinstvo nije registrovano, mesto, adresu i tačku na mapi, svoju ulogu (nosilac ili član), opis onoga što proizvodite i kako, i broj telefona nosioca, odnosno svoj kad nosilac nema nalog. Daješ izjavu da su podaci tačni. Ako na tvom profilu još nije upisano ime i prezime, prijava ga traži; ono ide na tvoj profil, ne na gazdinstvo, i drugima se prikazuje samo ako uključiš prikaz imena.

Zatim postavljaš najmanje tri oglasa hrane ili poljoprivrednih proizvoda u ime gazdinstva i, ako gazdinstvo može da ima članove, pozivaš članove gazdinstva koje lično znaš. Kad je sve spremno, prijavu šalješ Fondaciji na pregled.

Pre odobrenja Fondacija razgovara sa nosiocem, telefonom ili uživo, da se uveri da gazdinstvo postoji i proizvodi ono što je navedeno; sa ostalim članovima ne razgovara. Tim razgovorom ne ulaziš u Kolo i u njemu se ne traže dokumenti. Broj telefona vidi samo Fondacija, koristi ga samo za taj razgovor i briše ga kad odluči o prijavi; broj za spisak onih koji žele da ih neko nazove ostavlja se posebno. Ako nešto nedostaje, prijava se vraća na dopunu sa objašnjenjem šta treba dopuniti.`,
      },
      {
        id: 106,
        pitanje: `Ko može biti član gazdinstva?`,
        odgovor: `Član gazdinstva je korisnik koji stalno ili povremeno radi na gazdinstvu. Može biti član samo jednog gazdinstva.

Članove poziva član gazdinstva koji je član Kola, i to ljude koje lično zna; za pozvanog odgovara onaj ko ga je pozvao. Pozvani prihvata poziv, uz izjavu da radi na gazdinstvu i svoje ime i prezime. Gazdinstvo koje je prijavio kandidat ili gost Kola prima članove tek kad njega potvrdi član Kola, odnosno Fondacija.

Gazdinstvom na platformi upravljaju njegovi članovi koji su članovi Kola i onaj ko ga je prijavio. Za tačnost podataka odgovara jedno lice: nosilac upisanog gazdinstva, odnosno onaj ko je prijavu podneo kad gazdinstvo nije u registru.`,
      },
      {
        id: 107,
        pitanje: `Koliki je doprinos gazdinstva i kada se upisuje?`,
        odgovor: `Kad Fondacija odobri gazdinstvo, članovima pripadaju POENI po redu pristupanja: prvom članu 5.000, a drugom do šestog po 2.000. Gazdinstvo sa jednim članom ima ukupno 5.000, sa tri člana 9.000, a sa šest ili više 15.000 POENA.

POENI ti se upisuju kad ispuniš dva uslova: da imaš oglas kojim nešto nudiš, u ime gazdinstva ili lični, i da si u Kolu. Do tada ih vidiš na ekranu POEN kao zabeležen doprinos.

Doprinos gazdinstva možeš imati samo po jednom gazdinstvu.`,
      },
      {
        id: 108,
        pitanje: `Šta znači oznaka DOMAĆE na oglasu?`,
        odgovor: `Kad član gazdinstva postavlja oglas, bira da li ga postavlja u ime gazdinstva ili kao lični oglas, na primer kad nudi uslugu ili znanje koje nije vezano za gazdinstvo.

Oglas u ime odobrenog gazdinstva nosi oznaku DOMAĆE i vodi na profil gazdinstva. Oznaka znači samo to da je oglas postavljen u ime gazdinstva koje je pristupilo sistemu. Fondacija ne proverava i ne jemči poreklo, kvalitet ni bezbednost ponuđenog; za to odgovara onaj ko je oglas postavio.

Iznos u oglasu određuje onaj ko oglas postavlja. POEN iz razmene uvek ide u lični zapis onoga ko je oglas postavio; gazdinstvo nema zajednički zapis.`,
      },
      {
        id: 109,
        pitanje: `Da li se na mapi vidi moja adresa?`,
        odgovor: `Vidi se. Odobreno gazdinstvo je na mapi tačkom na tačnoj lokaciji, uz naziv, mesto, opis, oglase i nadimke članova, a adresa se ispisuje uz izjavu koju daješ u prijavi. Prikaz je uslov doprinosa gazdinstva i traje dok gazdinstvo postoji. Tačku možeš da pomeriš klikom na mapu.

Prikaz prestaje kad gazdinstvo prestane, na primer brisanjem. Tada se članovima otpisuje doprinos gazdinstva, i kad im zapis time ode u minus. Minus nije dug: popunjava ga prvi POEN koji stigne. Pre brisanja vidiš koliko će ti biti otpisano.`,
      },
      {
        id: 110,
        pitanje: `Šta ako je moje gazdinstvo prijavio neko drugi?`,
        odgovor: `Javi se Fondaciji. Prijava tuđeg gazdinstva bez znanja njegovih članova je lažna izjava. Kad je Fondacija utvrdi, gazdinstvo prestaje, a doprinos gazdinstva se otpisuje svima koji su bili članovi. Iz sistema se isključuje samo onaj ko je lažnu izjavu dao ili za nju znao. Svako na koga se to odnosi dobija obaveštenje i može da podnese prigovor.`,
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
        pitanje: `Šta je zadruga u KOLO sistemu?`,
        odgovor: `Zadruga je mesto gde komšije zajedno primaju i dele ono što proizvedu: doneseš krompir sa svoje bašte, zadruga ti prepiše POENE, a krompir izdaje zadrugaru ili drugoj zadruzi.

Pravno, to je zadruga upisana u registar po Zakonu o zadrugama, koja sa Fondacijom ima ugovor o saradnji i deluje u jednom naselju. Njome upravljaju zadrugari. Fondacija u njoj nema ni glas ni udeo.`,
      },
      {
        id: 112,
        pitanje: `Kako se osniva zadruga u mom mestu i ko može biti zadrugar?`,
        odgovor: `Prva zadruga u mestu može da se upiše u sistem kad u tom mestu ima najmanje 50 ljudi u Kolu. U njenom osnivanju pomaže Fondacija. Napredak svog mesta vidiš na strani „Zadruge“; mesto kome pripadaš je ono koje si naveo u nalogu. Svaka sledeća zadruga u istom mestu traži najmanje pet zadrugara.

Zadruga se najpre upisuje u registar po Zakonu o zadrugama, a sa Fondacijom zaključuje ugovor o saradnji.

Zadrugar može biti samo neko ko je u Kolu i koga je zadruga primila po svojim pravilima, i to samo u jednoj zadruzi.`,
      },
      {
        id: 114,
        pitanje: `Kako izgleda razmena preko zadruge?`,
        odgovor: `Doneseš zadruzi dobro, na primer krompir sa svoje bašte. Zadruga ga prima na raspodelu u ime i za račun zadrugara i pri prijemu ti prepisuje POEN iz svog zapisa. Taj POEN je tvoj: trošiš ga u zadruzi, kod drugih korisnika, ili ga zadržavaš.

Zadruga dobro izdaje zadrugaru ili drugoj zadruzi, i pri izdavanju se POEN vraća u zapis zadruge. Na isti način zadruga beleži korišćenje svoje opreme, mehanizacije ili zemljišta, usluge i zadatke za zajednicu.

Broj POENA za prijem, izdavanje i rad određuje zadruga, svojim organima i po svojim pravilima. Fondacija taj iznos ne određuje, ne preporučuje i ne odobrava.`,
      },
    ],
  },
  {
    id: "programi",
    naslov: "Programi podrške i zadaci za zajednicu",
    uvod: "Programi podrške i zadaci za zajednicu su predviđeni pravilima i još nisu počeli.",
    pitanja: [
      {
        id: 16,
        pitanje: `Šta su programi podrške i koji postoje?`,
        odgovor: `Programi podrške su predviđeni za one čije se učešće u zajednici ne vidi kroz pojedinačna davanja i primanja. Još nisu počeli. Predviđena su četiri:

• Podrška majkama i drugim primarnim starateljima deteta; iznos zavisi od broja i uzrasta dece.

• Podrška starijima, od 50 godina naviše; iznos raste sa godinama.

• Podrška studentima, redovno upisanim u visokoškolsku ustanovu.

• Posebna podrška, za ljude u otežanim okolnostima (vidi sledeće pitanje).

Prijava ide kroz platformu i otvorena je svima koji su u Kolu, i gostu Kola. Dokumenti se ne prilažu: unosiš samo podatke, na primer datum rođenja deteta. Da ispunjavaš uslove, potvrđuje član Kola koji te lično zna, odnosno Fondacija. POENI se zatim upisuju sami, dok prijava važi, bez prijavljivanja pojedinačnih aktivnosti.

Uneti podaci nisu javni, obrađuju se samo uz tvoj pristanak, a pristanak možeš da povučeš kad hoćeš. Iznosi i bliži uslovi su u Pravilniku o programima podrške.`,
      },
      {
        id: 18,
        pitanje: `Šta je Posebna podrška i kako se prijavljuje?`,
        odgovor: `Posebna podrška je program za ljude u Kolu koji su u otežanim okolnostima. Dva su osnova.

Prvi je smanjena sposobnost: imaš rešenje nadležnog organa o invaliditetu ili zbog bolesti ne možeš da učestvuješ, ili si u tome bitno ograničen. Ako je to lice punoletno i u Kolu, pravo je njegovo; ako nije u Kolu ili je maloletno, pravo ostvaruje onaj ko se o njemu stara, odnosno roditelj.

Drugi je gubitak doma: u nepogodi, požaru, poplavi ili prinudnoj raseljenosti izgubio si dom ili imovinu potrebnu za život. Taj osnov traje dvanaest meseci od događaja.

Pri prijavi se traži samo da rešenje postoji, ne njegov sadržaj, stepen ni dijagnoza. Kod bolesti i gubitka doma dokaz je tvoja izjava, uz potvrdu člana Kola koji te lično zna, odnosno Fondacije.

Ljudi u Kolu vide da primaš Posebnu podršku i koliko, ali ne i po kom osnovu. Osnov vidiš ti i lice koje u Fondaciji obrađuje prijavu.`,
      },
      {
        id: 20,
        pitanje: `Mogu li biti u više programa istovremeno?`,
        odgovor: `Da, ako ispunjavaš uslove za više programa; na primer, majka koja studira. Svaki program se prijavljuje posebno.

Programi podrške i zadaci za zajednicu dele zajednički dnevni okvir, koji zavisi od toga koliko ljudi u zajednici jedni drugima daju i primaju. Kad je toga malo, i iznosi su manji; kad niko ništa ne daje i ne prima, okvira nema.`,
      },
      {
        id: 19,
        pitanje: `Šta su zadaci za zajednicu?`,
        odgovor: `Zadaci za zajednicu su rad od koga korist imaju svi, a koji bi inače ostao nevidljiv: volontiranje, briga o starijima, rad u zajedničkim aktivnostima. Još nisu počeli.

Sve ide kroz objavljen zadatak: neko ga objavi, neko ko je u Kolu se prijavi i izvrši ga, izvršenje se potvrdi, i tek tada se upisuju POENI. Na početku zadatke objavljuje i izvršenje potvrđuje Fondacija, a kad zajednica počne da odlučuje, i Gornje Kolo i čuvari Kola.

Tarife po satu nema. Uz zadatak stoji predloženi broj POENA, ali koliko će se upisati zavisi od toga koliko je doprinosa tog dana.`,
      },
      {
        id: 64,
        pitanje: `Je li ovo posao? Imam li prihod, ugovor ili zagarantovan mesečni iznos?`,
        odgovor: `Ne. Zadatke biraš sam, radiš svojim tempom i možeš odustati kad hoćeš.

Iznos nije zagarantovan: predloženi POEN je težina u raspodeli dnevnog okvira, pa koliko će se upisati zavisi od toga koliko je doprinosa tog dana. Ono što tog dana ne stane u okvir ne prenosi se za sutra.`,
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
        pitanje: `Da li je iko od regulatora (NBS, Poreska, Poverenik) potvrdio da je ovo legalno, ili samo Fondacija tako tvrdi?`,
        odgovor: `Ne. Nijedan organ nije izdao mišljenje o KOLO sistemu i ne tražimo ga unapred. Sistem radi ovako: POEN se ne pretvara u dinare, novac ulazi samo u Fondaciju kao donacija na račun, a Fondacija ne drži tuđ novac. Ako organ postavi pitanje, odgovaramo mu i, ako treba, menjamo ono što sistem radi.

Za zaštitu ličnih podataka uvek imaš pravo da se obratiš Povereniku za informacije od javnog značaja i zaštitu podataka o ličnosti.`,
      },
      {
        id: 48,
        pitanje: `Redovno prodajem viškove (med, rakija, zimnica) ili pružam zanatske usluge, treba li mi račun, PDV ili registrovana delatnost? Ko snosi porez?`,
        odgovor: `KOLO ti ne obračunava porez i ne izdaje račune u tvoje ime. Za robu i usluge koje nudiš važe isti propisi kao i van platforme: ako inače izdaješ račun, izdaješ ga i ovde. Ako redovno nudiš robu ili uslugu, posavetuj se sa knjigovođom.

Za neka dobra postoje i posebni propisi o proizvodnji, prometu i oglašavanju, naročito za alkoholna pića. Oni važe i ovde, bez obzira na količinu. O rakiji i vinu postoji posebno pitanje.

Svoje poreske obaveze vodiš sam, kao i van KOLA. Za robu, isporuku i dogovor odgovarate ti i druga strana; Fondacija nije strana u razmeni.`,
      },
      {
        id: 123,
        pitanje: `Smem li na Pijaci da nudim domaću rakiju ili vino?`,
        odgovor: `Rakija i vino na Pijaci nisu zabranjeni, ali KOLO ne menja nijedan propis koji se na njih odnosi: za alkoholna pića važe isti propisi o proizvodnji, prometu, akcizi i oglašavanju kao i van platforme.

Ko je upisan kao proizvođač, nudi ih kao i bilo gde drugo: u originalnom pakovanju, sa deklaracijom i akciznom markicom. Za rakiju i vino proizvedene za sopstvene potrebe propisi ne predviđaju promet, ni u malim količinama.

Oglas kojim nudiš alkoholno piće objavljuje se kao svaki drugi. Kad Fondacija utvrdi da se oglasom nudi alkoholno piće, označi ga i o tome te obavesti. Takav oglas ne nosi doprinos za prvi oglas, ne računa se u oglase gazdinstva i ne nosi oznaku DOMAĆE. Fondacija ne proverava da li je ponuđač registrovan; za ono što nudi odgovara onaj ko nudi.

Za svoj slučaj pitaj Poresku upravu, odnosno ministarstvo nadležno za poljoprivredu.`,
      },
      {
        id: 49,
        pitanje: `Utiče li učešće u KOLO sistemu i POEN na moju penziju ili socijalna davanja?`,
        odgovor: `Fondacija ti ne isplaćuje novac i POEN se ne pretvara u dinare. Kako to vidi služba koja ti isplaćuje penziju ili davanje, odlučuje ona; ako nisi siguran, pitaj PIO ili knjigovođu.

Ono što naplaćuješ u dinarima van sistema je tvoja delatnost.`,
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
        odgovor: `Sada sve odluke donosi KOLO Fondacija, preko Upravnog odbora. Kad ukupan zapisan doprinos dostigne 1.000.000 POENA, uključuje se Gornje Kolo, u kome glasaju čuvari Kola. Od tada Upravni odbor njegove odluke o pravilima usvaja i sprovodi. Odbiti ih može samo ako su protivne zakonu ili Statutu ili izlaze iz nadležnosti Gornjeg Kola, i to javno i sa obrazloženjem. O dinarskim sredstvima Gornje Kolo daje preporuke, na koje Upravni odbor odgovara sa obrazloženjem.`,
      },
      {
        id: 27,
        pitanje: `Šta sprečava zloupotrebu od strane admina ili osnivača?`,
        odgovor: `Nekoliko stvari, koje rade zajedno.

Niko ne može da stvori POEN ni iz čega: svaki upis ima isti takav minus u zapisu Protokola, pa je zbir svih zapisa uvek nula.

Protokol ne odlučuje po nahođenju. Sve upisuje po unapred objavljenim pravilima, a kod je javan i svako može da ga proveri.

Istorija se ne prepravlja: svaka ispravka ide novim zapisom, i to vide ljudi u Kolu.

Kad se uključi Gornje Kolo, o pravilima odlučuju čuvari Kola, a Upravni odbor njihove odluke sprovodi.`,
      },
      {
        id: 28,
        pitanje: `Šta je Gornje Kolo i kada se uključuje?`,
        odgovor: `Gornje Kolo je telo u kome čuvari Kola odlučuju o pravilima sistema. Ne bira se: čuvar Kola u njega ulazi kad aktivira ZRNO, a izlazi kad mu nijedno ZRNO više nije aktivno.

Uključuje se samo, kad ukupan zapisan doprinos dostigne 1.000.000 POENA. Do tada odluke donosi Fondacija. Posle toga o izmenama pravila i o programima odlučuje Gornje Kolo, a Upravni odbor njegove odluke sprovodi.

Glasa se po kvadratnom korenu: glasova imaš koliko je kvadratni koren tvojih aktivnih ZRNA, pa 100 ZRNA daje 10 glasova, a 10.000 ZRNA 100. Tako odluku pre nosi širina učešća nego gomilanje.

Predlog može da podnese svako ko je u Kolu. O njemu se glasa ako ga podrži bar jedan čuvar Kola; Fondacija ne odlučuje o tome da li će se glasati.`,
      },
    ],
  },
  {
    id: "sporovi",
    naslov: "Sporovi i nepoštovanje pravila",
    pitanja: [
      {
        id: 32,
        pitanje: `Šta se dešava kada se neko ne pridržava pravila?`,
        odgovor: `Sistem ima trajno pamćenje: svaki prepis ostaje zabeležen pod nadimkom i vidljiv ljudima u Kolu, pa loše ponašanje ostaje vidljivo.

Fondacija može privremeno suspendovati nalog (najviše 30 dana, uz pravo korisnika da bude obavešten o razlozima i da se izjasni) ili pri težoj povredi pravila isključiti korisnika.

Isključeni korisnik gubi pristup, POEN i ZRNO se otpisuju Protokolu, lični podaci se brišu, a nadimak se zamenjuje neutralnom oznakom.`,
      },
      {
        id: 33,
        pitanje: `Mogu li podneti prigovor na odluku Fondacije?`,
        odgovor: `Da. Prigovor sa svog profila može da podnese svaki korisnik, i pre ulaska u Kolo: na prepis povodom razmene, na deo iz zajedničke nabavke, na vaučer, na odluku o ulasku u Kolo, na suspenziju i isključenje, na odluku o programu, na odluku o gazdinstvu, njegovom prestanku i otpisu, na uklonjen oglas, na netačan podatak o sebi i na svaku drugu odluku Fondacije koja se na njega odnosi.

Fondacija mora rešiti prigovor u roku od 30 dana, sa obrazloženjem.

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

Posetilac bez naloga vidi zbirne brojeve sistema i oglase na Pijaci, bez pojedinačnih prepisa.

Kandidat Kola vidi iznose i vreme prepisa, bez nadimaka strana i bez stanja. Tuđi profil vidi sužen: nadimak, sliku, mesto ako je prikazano, status, oglase i broj preporuka.

Ko je u Kolu, vidi nadimke, sve prepise sa nadimcima strana, stanja i profile.

Listu donacija kandidati Kola i ljudi u Kolu vide isto: ime javnog donatora, iznos i datum, bez nadimka.

Oglas na Pijaci (opis, iznos u POENIMA, mesto, nadimak) vidi svako. Kontakt i vezu sa istorijom vide samo ljudi u Kolu.`,
      },
      {
        id: 121,
        pitanje: `Ko vidi moj broj kad tražim da me neko nazove?`,
        odgovor: `Spisak vide samo članovi Kola. Ime i broj otvara jedan član Kola, klikom, najduže na deset minuta, i dok su kod njega otvoreni, drugi ih ne vidi. Fondacija beleži ko je tvoje podatke otvorio. Taj zapis vidi samo Fondacija, ne izvozi se kroz platformu, a ti ga dobijaš na zahtev na privatnost@ekolo.rs. Zahtev, ime i broj sa spiska brišu se kad uđeš u Kolo, kad povučeš pristanak ili kad ugasiš nalog.`,
      },
      {
        id: 56,
        pitanje: `Može li me neko prepoznati po iznosima i vremenu prepisa?`,
        odgovor: `Može. Nadimak te ne čini nevidljivim: iznosi, vreme i učestalost prepisa mogu posredno pokazati ko si, naročito u maloj sredini gde se ljudi poznaju. Zapis pod nadimkom je ugrađen u sistem i ne može se isključiti.

Šta te štiti: tvoje ime ne stoji ni u jednom zapisu POENA. Posetilac bez naloga vidi samo zbirne brojeve, a pojedinačne prepise sa nadimcima vide tek ljudi u Kolu. Imejl i mreža potvrda nikada nisu javni.

Na tebi je da nadimak ne sadrži podatke koji bi te odali.`,
      },
      {
        id: 35,
        pitanje: `Kako se štiti moja privatnost?`,
        odgovor: `Prikupljamo samo podatke koji su neophodni za rad; to je jedan od temelja KOLA. U Kolo ulaziš preko čoveka koji te zna, bez dokumenata, a platforma beleži samo da je potvrda data.

Fondacija ne prodaje podatke i ne deli ih sa trećima za njihove svrhe. Obrađuju ih samo pružaoci infrastrukture u njeno ime, navedeni u Politici privatnosti, a nadležnim organima se dostavljaju samo kad zakon nalaže.

Svoje podatke možeš da preuzmeš kad hoćeš. Brisanjem naloga brišu se lični podaci, a brojčana istorija ostaje pod neutralnom oznakom.`,
      },
      {
        id: 78,
        pitanje: `Gde se nalaze serveri i prelaze li moji podaci granicu Srbije?`,
        odgovor: `Aplikacija i baza podataka su u Evropskoj uniji, u Frankfurtu. Evropska unija je na listi država koje obezbeđuju primeren nivo zaštite podataka.

Pružaoci te infrastrukture imaju sedište u Sjedinjenim Američkim Državama, pa je odatle moguć pristup radi podrške i održavanja. U Sjedinjenim Američkim Državama se obrađuju slike koje postavljaš, mejlovi koje platforma šalje i, samo uz tvoj pristanak, podaci o posećenosti. Spisak obrađivača je u Politici privatnosti.

Tvoja prava (uvid, ispravka, brisanje, prenosivost i pritužba Povereniku) ista su gde god da su serveri.`,
      },
      {
        id: 36,
        pitanje: `Kako izlazim iz sistema?`,
        odgovor: `Nalog brišeš kad hoćeš, iz podešavanja profila. Pre toga možeš da prepišeš svoje POENE nekome drugom. Sve ZRNO se pri brisanju otpisuje, a POENI koji ostanu se poništavaju.

Lični podaci se brišu: imejl, ime i prezime, sve što si sam uneo i oglasi. Nadimak se zamenjuje neutralnom oznakom, a brojčana istorija prepisa ostaje, da bi zbir u evidenciji ostao tačan. Fondacija zadržava unutrašnju oznaku naloga, pa ti zapisi i dalje jesu podaci o ličnosti.

Kod i sadržaj koje si objavio pod otvorenim licencama i dalje nose tvoje autorstvo.`,
      },
      {
        id: 37,
        pitanje: `Šta sa POENOM u slučaju smrti, može li se naslediti?`,
        odgovor: `Ne. Pri smrti korisnika nalog se gasi, a POEN i ZRNO se otpisuju Protokolu; ne nasleđuju se.`,
      },
    ],
  },
  {
    id: "tehnika",
    naslov: "Tehnika i otvoren kod",
    pitanja: [
      {
        id: 71,
        pitanje: `Kakav je sigurnosni model? Je li blockchain?`,
        odgovor: `Nije blockchain. Evidenciju vodi Protokol, na infrastrukturi koju drži Fondacija. Odlučivanje se vremenom prenosi sa osnivača na zajednicu, ali evidencija ostaje na jednom mestu.

POEN se ne može iskovati: svaki upisan POEN ima isti takav minus u zapisu Protokola, a redovne automatske provere potvrđuju da je zbir svih zapisa nula. Ni admin ne može nekome ručno da doda POENE mimo objavljenih pravila.

Istorija se ne prepravlja: ispravke idu novim zapisom u suprotnom smeru, a administratorske radnje se beleže.

To je pravilo ugrađeno u softver, a ne kriptografska garancija kakvu daje javni blockchain. Zato su tu i šifrovanje podataka, redovne kopije na odvojenim mestima i otvoren kod koji svako može da pregleda.`,
      },
      {
        id: 80,
        pitanje: `Gde je javni kod i mogu li sam da ga pokrenem?`,
        odgovor: `Ceo izvorni kod je javan na GitHub-u: https://github.com/alvaserbia-prog/kolo-platform-izvor

Možeš da ga pregledaš, preuzmeš i pokreneš sopstvenu kopiju. Licenca AGPL-3.0 to dozvoljava uz jedan uslov: ako svoju kopiju pustiš kao javni servis, moraš i sam da objaviš svoj kod, sa svim izmenama, pod istom licencom. Uputstva za pokretanje su u fajlovima README i .env.example.

Doprinosi kodu se primaju uz potpis o poreklu doprinosa, opisan u fajlu CONTRIBUTING. POENI za takav rad upisivaće se kroz zadatke za zajednicu, kad oni počnu.

Dokumentacija i tekstovi su pod licencom CC BY-SA 4.0.`,
      },
    ],
  },
];

const SVA_PITANJA: FaqPitanje[] = FAQ_SEKCIJE.flatMap((s) => s.pitanja);

export function poBrojevima(brojevi: number[]): FaqPitanje[] {
  return brojevi
    .map((n) => SVA_PITANJA.find((p) => p.id === n))
    .filter((p): p is FaqPitanje => p !== undefined);
}

import { FAQ_SEKCIJE_EN } from "./faq-data-en";
import { FAQ_SEKCIJE_HR } from "./faq-data-hr";
import { FAQ_SEKCIJE_RU } from "./faq-data-ru";
import { FAQ_SEKCIJE_HU } from "./faq-data-hu";
import { FAQ_SEKCIJE_BS } from "./faq-data-bs";
import { FAQ_SEKCIJE_SK } from "./faq-data-sk";

/**
 * Svaki prevedeni jezik ima svoj FAQ set; „sr“ i „sr-Cyrl“ koriste original
 * (ćirilica se izvodi transliteracijom u prikazu, isti podaci).
 *
 * ⚠️ `id` sekcija i pitanja MORAJU biti isti u svim jezicima — `getFaqPoBrojevima`
 * bira pitanja po broju, pa bi razmimoilaženje tiho izbacilo pitanje iz prikaza.
 * Proverava se testom `__tests__/faq-paritet.test.ts`.
 */
const PO_JEZIKU: Record<string, FaqSekcija[]> = {
  en: FAQ_SEKCIJE_EN,
  hr: FAQ_SEKCIJE_HR,
  ru: FAQ_SEKCIJE_RU,
  hu: FAQ_SEKCIJE_HU,
  bs: FAQ_SEKCIJE_BS,
  sk: FAQ_SEKCIJE_SK,
};

/**
 * Returns FAQ sections for a given locale; falls back to Serbian.
 */
export function getFaqSekcije(locale: string): FaqSekcija[] {
  return PO_JEZIKU[locale] ?? FAQ_SEKCIJE;
}

/**
 * Returns selected FAQ questions by ID for a given locale.
 */
export function getFaqPoBrojevima(ids: number[], locale: string): FaqPitanje[] {
  const sekcije = getFaqSekcije(locale);
  const sva = sekcije.flatMap((s) => s.pitanja);
  return ids
    .map((n) => sva.find((p) => p.id === n))
    .filter((p): p is FaqPitanje => p !== undefined);
}
