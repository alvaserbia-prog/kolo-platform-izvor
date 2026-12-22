import type { FaqSekcija } from "./faq-data";

/**
 * Magyar GYIK-fordítás.
 *
 * A szóhasználat a messages/hu.json-ban már meghonosodott alakokat követi:
 * POEN, ZRNO, Protokoll, Alapítvány, Kolo, Felső Kolo, Piac,
 * megerősítés, becenév, pártfogó, Igazgatótanács.
 *
 * ⚠️ A szakaszok és kérdések `id` értékeinek EGYEZNIÜK KELL a szerb eredetivel
 * (faq-data.ts) — ezekre épül a `getFaqPoBrojevima`, amely egyes kérdéseket más
 * oldalakra emel be.
 */
export const FAQ_SEKCIJE_HU: FaqSekcija[] = [
  {
    id: "pocetnici",
    naslov: "Kezdőknek",
    pitanja: [
      {
        id: 42,
        pitanje: `Senkit sem ismerek a Kolóban — bevezethet engem bárki?`,
        odgovor: `Igen. Válaszd a „Szeretném, ha felhívna valaki” lehetőséget. Megadod a településedet, pár szót magadról, hogy mikor vagy elérhető, és a telefonszámodat. Egy Kolo-tag legkésőbb hét napon belül felhív. Ha a beszélgetés után úgy ítéli meg, hogy felelősséget tud vállalni érted, bevezet a Kolóba, és Kolo-vendég leszel. A beszélgetés erre nem kötelezi.

Az ismeretség gyakran magában a Kolóban jön létre: ha személyesen adsz valakinek valamit, vagy kapsz tőle, az a személy megismer, és megerősíthet. A megerősítés távolról is lehetséges, ha az, aki megerősít, valóban ismer.

Hogy ki látja a számodat, azt a „Magánélet és kilépés” szakasz írja le.`,
      },
      {
        id: 43,
        pitanje: `Tényleg ingyenes, kell fizetnem vagy adományoznom?`,
        odgovor: `Ingyenes. Nincs előfizetés, jutalék vagy fizetős funkció, és a Kolóba nem befizetés, hanem egy ember vezet be.

Az adományok még nem indultak el, és amikor elindulnak, önkéntesek lesznek, és semminek sem lesznek feltételei. POEN-t egyetlen dinár nélkül is bejegyeznek neked: az első hirdetésért, amikor belépsz a Kolóba, vagy amikor valakit bevezetsz, és az is átír neked, akinek adsz valamit.`,
      },
      {
        id: 44,
        pitanje: `Mi az első lépésem, és hogyan jutok POEN-hez?`,
        odgovor: `Az első lépés az első hirdetés: tedd közzé, amid van, vagy amihez értesz, még mielőtt belépsz a Kolóba. A hirdetésnek legyen címe, leírása, fényképe, kategóriája és települése. Amikor az Alapítvány jóváhagyja az első hirdetésedet, amelyben kínálsz valamit, 1000 POEN-t jegyeznek be neked, fiókonként egyszer.

A második lépés a belépés a Kolóba. Neked és annak, aki megerősített vagy bevezetett, fejenként 1000 POEN-t jegyeznek be, amint megteszed az első hozzájárulásodat, például azt a hirdetést.

Ezután akkor kapsz POEN-t, amikor adsz vagy megteszel valamit valakinek, mert ő átírja neked, és amikor valakit bevezetsz vagy megerősítesz: fejenként 1000 POEN neked és neki, amikor ő megteszi az első hozzájárulását. A közösségi feladatok és a támogatási programok még nem indultak el.`,
      },
      {
        id: 45,
        pitanje: `Mennyi időmet veszi el, mindig aktívnak kell lennem?`,
        odgovor: `Nem kell. Nincs olyan minimális bejelentkezés, hozzájárulás vagy csere, amelyet teljesítened kellene ahhoz, hogy megtartsd a fiókodat.

Annyit veszel részt, amennyit és amikor szeretnél. A közösségi feladatok, a csere a Piacon és a ZRNO bejegyzése lehetőségek, nem kötelességek. Nincs minimális időtartam és felmondási idő.

Ha szünetet tartasz, a bejegyzésed vár rád. A POEN-ed nem jár le, a bejegyzésedben marad, amíg át nem írod másnak, vagy meg nem szünteted a fiókodat.

A rendszerből bármikor kiléphetsz, a profilbeállításokból.`,
      },
      {
        id: 46,
        pitanje: `Mi a becenév, fel kell fednem a valódi nevemet, vagy el kell küldenem a személyi igazolványomat?`,
        odgovor: `A becenév egy név, amelyet te magad választasz, és amelyen mások látnak. Jobb, ha nem tartalmazza a valódi nevedet: kis közösségben a becenév, a település és az, amit kínálsz, elárulhatja, ki vagy.

Regisztrációkor csak becenevet, e-mail-címet és jelszót kérünk. Nem kérünk személyi számot (JMBG), személyi igazolványt vagy fényképet, sem ekkor, sem a Kolóba való belépéskor: azt, hogy valódi vagy, egy ember erősíti meg, aki ismer.

Családi és utónevet csak öt dologhoz kérünk: gazdasághoz, nyilvános adományhoz, szövetkezethez, pártfogás bejelentéséhez és telefonhíváshoz. Másoknak csak akkor jelenik meg, ha bekapcsolod a név megjelenítését. A nevedet és a telefonszámodat magad megmutathatod a Kolóban lévőknek, és bármikor visszavonhatod. Nélkülük csak a könnyebb megegyezést veszíted el. Az e-mail-cím soha nem látható nyilvánosan.`,
      },
      {
        id: 76,
        pitanje: `Hogyan ismerem fel a csalást, mit nem kér tőlem soha a KOLO?`,
        odgovor: `Ha valaki valamit kér erről a listáról, az nem az Alapítvány, hanem valaki, aki az Alapítványnak adja ki magát.

Soha nem kérünk pénzt a hozzáférésért. A regisztráció és a használat ingyenes. Az adomány és a pártfogás önkéntes, és kizárólag az ekolo.rs hivatalos csatornáin keresztül fizethető be, soha nem magánszámlára, és soha nem egy sürgető üzenet alapján.

Soha nem kérünk jelszót, PIN-kódot vagy bankkártyaszámot. Az Alapítványtól senki sem fogja elkérni a jelszavadat vagy az üzenetben kapott kódot. A jelszavadat csak az ekolo.rs oldalon add meg, soha ne olyan oldalon, ahová üzenetben vagy e-mailben kapott linken keresztül jutottál.

A regisztrációhoz és a Kolóba való belépéshez nem kérünk dokumentumokat. Sem személyi számot (JMBG), sem a személyi igazolvány vagy az útlevél fényképét. A Kolóba való belépés az ismeretségen alapul, nem iratokon.

A POEN nem váltható pénzre. Nem cserélhető dinárra, nem adható tovább pénzért, és az Alapítvány nem vásárolja vissza. Minden ajánlat, amely hasznot, pénz-visszatérítést vagy a POEN dinárra váltását ígéri, csalási kísérlet, bárki küldte is.

A Piacon csak akkor írd át a POEN-t, amikor megkaptad az árut vagy a szolgáltatást. Ha valaki sürget, hogy előre írd át, állj el a cserétől.

Ha bármi ilyennel találkozol: ne adj meg adatokat, ne kattints a linkre, és írj nekünk a kontakt@ekolo.rs címre.`,
      },
      {
        id: 82,
        pitanje: `Olyasvalakivel cserélek, aki még nincs a Kolóban, mekkora a kockázat?`,
        odgovor: `A kockázatot te viseled: ha átírod a POEN-t, de nem kapod meg, amiben megegyeztetek, az átírás nem érvénytelenítődik magától. Ezért a POEN-t csak akkor írd át, amikor megkaptad az árut vagy a szolgáltatást.

Mit jelentenek a jelölések. A Kolo-tagot valaki megerősítette, aki személyesen ismeri. A Kolo-vendéget bevezették a Kolóba, de egy őt személyesen ismerő Kolo-tag még nem erősítette meg. Mindkettőjükért felel valaki: az, aki megerősítette, illetve bevezette őket. A Kolo-jelölt még nincs a Kolóban, és a hirdetése ezt jelöléssel mutatja.

Ha a csere meghiúsul, a profilodról kifogást nyújthatsz be az Alapítványhoz, az átírástól számított 30 napon belül. A másik félnek hét napja van nyilatkozni, majd az Alapítvány dönt, indoklással. Ha érvényteleníti az átírást, a teljes összeg visszakerül hozzád.

A legjobb, ha személyesen találkoztok. Így kisebb a kockázat, és ismeretség is születik, amelyből a Kolóba való belépés is következhet.`,
      },
    ],
  },
  {
    id: "ukljucivanje",
    naslov: "Belépés a Kolóba",
    pitanja: [
      {
        id: 7,
        pitanje: `Hogyan lépek be a Kolóba, és mit nyerek vele?`,
        odgovor: `A Kolóba valaki vezet be, aki már benne van. Ha egy Kolo-tag erősít meg, aki személyesen ismer, Kolo-tag leszel. Ha egy Kolo-tag telefonbeszélgetés után, vagy egy téged ismerő Kolo-vendég vezet be, Kolo-vendég leszel. Mindkét esetben megmutatod vagy lediktálod a kódodat. Dokumentumokat nem kérünk.

Mit tehetsz már a belépés előtt: hirdetéseket adsz fel, amennyit akarsz, válaszolsz azoknak, akik megkeresnek, POEN-t írsz át és kapsz, utalványokat veszel fel, és magad is írhatsz a hirdetőknek, naponta legfeljebb három új beszélgetést kezdve. Amíg nem vagy a Kolóban, a hirdetéseden jelölés mutatja, hogy még nem vagy az ismeretségi láncban.

Mit nyersz a belépéssel: a hirdetésben szereplő telefonszámot, napi korlát nélküli beszélgetést és a bejegyzések teljes áttekintését, becenevekkel. Neked és annak, aki bevezetett, fejenként 1000 POEN-t jegyeznek be, amint megteszed az első hozzájárulásodat. Amikor elindulnak, a belépés a támogatási programokat, a szövetkezeteket, a beszerzéseket és a ZRNO-t is megnyitja.

A Kolo-vendéget később egy Kolo-tag erősíti meg, aki személyesen ismeri. A Kolo-tag a vendéggel ellentétben másokat is megerősíthet tagnak.`,
      },
      {
        id: 125,
        pitanje: `Hogyan küldhetek valakinek meghívót?`,
        odgovor: `Meghívót bárki küldhet, aki a Kolóban van. A menüben vagy a Főoldalon nyomd meg a „Meghívás a Kolóba” gombot, és küldd el a meghívót úgy, ahogy egyébként is tartjátok a kapcsolatot: Viberen, üzenetben, e-mailben. Amikor az illető fiókot nyit, és megjelöli, hogy ismer téged, megjelenik az Ismeretségek oldaladon, és akkor bevezetheted a Kolóba. Csak olyan embereknek küldd el, akiket személyesen ismersz, mert mindenkiért, akit bevezetsz, te felelsz.`,
      },
      {
        id: 126,
        pitanje: `Kaptam egy meghívót. Mi a következő lépés?`,
        odgovor: `Nyiss fiókot a meghívóban lévő linken keresztül, és jelöld meg, hogy ismered azt, aki meghív. Amikor ő is ugyanezt jelöli, a Kolóban vagy. Ha nem ismered, nyomd meg a „Nem ismerem ezt a személyt” gombot. Ekkor úgy léphetsz be a Kolóba, hogy megadod a számodat, és egy Kolo-tag felhív.`,
      },
      {
        id: 118,
        pitanje: `Hány embert erősíthetek meg vagy vezethetek be?`,
        odgovor: `A szám nincs korlátozva, csak a tempó: 24 órán belül legfeljebb öt megerősítés. Minden megerősítésed és bevezetésed beleszámít, a kapcsolódók listájáról adottak is. Mindegyik 24 órával a megadása után már nem számít, és csak akkor adhatod a következőt. A harmadiknál, a negyediknél és az ötödiknél figyelmeztetést kapsz. Minden más a szokásos módon működik. Ha több embert vezetsz be, oszd el a megerősítéseket néhány napra.`,
      },
      {
        id: 119,
        pitanje: `Mi történik, ha az, aki megerősített, távozik, vagy kiderül, hogy a megerősítés hamis?`,
        odgovor: `Ha az, aki megerősített vagy bevezetett, megszünteti a fiókját, a helyzeted és a POEN-ed megmarad. Ezeket csak a megállapított hamisság érvényteleníti, ezt pedig személyenként ítélik meg, és nem terjed át azokra, akiket az illető megerősített.

Akinek a Kolóba való belépését érvénytelenítik, Kolo-jelölt lesz: a fiókja megmarad, és a Kolóba újra bevezetheti vagy megerősítheti valaki, aki személyesen ismeri. Akinek csak a megerősítését érvénytelenítik, Kolo-vendég marad.

Aki olyasvalakit erősít meg vagy vezet be, aki nem valódi személy, elveszíti azt az 1000 POEN-t, akkor is, ha már elköltötte, és így a bejegyzése mínuszba kerül. A hamis megerősítés a Felhasználási feltételek súlyosabb megsértése, és rendszerint kizárással jár.`,
      },
      {
        id: 8,
        pitanje: `Szerbián kívül élek, részt vehetek?`,
        odgovor: `Igen. Az állampolgárságot nem kérdezzük, dokumentumokat nem kérünk. Hogy hol élsz, az a fiókodban megadott településből derül ki.

Aki Szerbián kívül él, ugyanúgy nyit fiókot, ad fel hirdetéseket, ad és kap, ír másoknak és lép be a Kolóba, mint bárki más: valaki vezeti be, aki ismeri, és aki bárhol lehet. Aki Bosznia-Hercegovinában él, gazdaságot is bejelenthet.

Egyelőre nem érhetők el számukra az adományok, az utalványok, a pártfogás, a beszerzések, a közösségi feladatok, a szövetkezetek és a támogatási programok.

A szabályzatokat szerb nyelven fogadták el, és ez a változat az irányadó; a fordítások az olvasó segítségére szolgálnak.`,
      },
      {
        id: 9,
        pitanje: `Lehet több fiókom vagy több becenevem?`,
        odgovor: `Nem. A szabály: egy ember, egy fiók, és ez a használat feltétele. Aki második fiókot nyit, kizárható.

A második fióknak nincs is értelme: a Kolóba egy embernek kell bevezetnie, aki azt állítja, hogy ismer, és aki a valótlan állításért felel.

Becenév egy van. Hogy hogyan módosítható, azt a „Módosíthatom a becenevemet?” kérdés írja le.`,
      },
      {
        id: 124,
        pitanje: `Lehet a gyerekeknek fiókjuk?`,
        odgovor: `Nem. Fiókot csak nagykorú nyithat: regisztrációkor megerősíted, hogy legalább 18 éves vagy. Az életkort nem ellenőrizzük, de azt a fiókot, amelyről megállapítjuk, hogy kiskorú nyitotta, megszüntetjük; ez nem kizárás, így a fiók a tizennyolcadik születésnap után újra megnyitható.

A gyerekek holmiját (ruhát, könyvet, játékot) a szülő kínálja és keresi, a saját fiókjából.`,
      },
      {
        id: 10,
        pitanje: `Módosíthatom a becenevemet?`,
        odgovor: `Igen, legfeljebb harminc naponta egyszer. A módosítás azonnal érvényes: a teljes fiókot, az előzményekkel együtt, mások az új becenéven látják, a régi pedig már nem látszik.

A becenév latin betűket, számjegyeket és a _ . - jeleket tartalmazhatja, szóköz és č, ć, š, ž, đ betűk nélkül. A profilodra mutató, korábban megosztott linkek továbbra is működnek, az elhagyott becenevet pedig senki más nem veheti fel.`,
      },
    ],
  },
  {
    id: "pijaca-donacije",
    naslov: "Piac",
    pitanja: [
      {
        id: 39,
        pitanje: `Eladás-e a csere a Piacon?`,
        odgovor: `A csere két fél megállapodása: az egyik árut vagy szolgáltatást ad, a másik annyi POEN-t ír át neki, amennyit a hirdető kért.

Ha a Piacon keresztül tevékenységet folytatsz, az adókötelezettségeid ugyanazok, mint azon kívül.`,
      },
      {
        id: 60,
        pitanje: `Hogyan határozzam meg az összeget a hirdetésben?`,
        odgovor: `A POEN-ben kifejezett összeget te magad határozod meg. Senki sem írja elő és nem korlátozza. Sokan abból az árból indulnak ki, amennyibe az adott dolog egyébként is kerül dinárban.

Csak tisztességet várunk el: pontos leírást, valós mennyiséget és minden feltételt. Hamis vagy megtévesztő leírás nem megengedett. A szállítást, a határidőt és a további feltételeket a másik féllel egyezteted.`,
      },
      {
        id: 41,
        pitanje: `Nyilvánosan látható a hirdetésem a Piacon?`,
        odgovor: `Igen. A hirdetés tartalma (a leírás, a POEN-ben kifejezett összeg, a hely és a beceneved) minden látogató számára látható, a nem regisztráltaknak is, hogy a csere elérhető és könnyen megtalálható legyen. Amíg nem vagy a Kolóban, a hirdetésen látható jelölés mutatja azt is, hogy a hirdető még nincs az ismeretségi láncban.

Ami nem nyilvános: a telefonszámodat csak a Kolóban lévők látják. A hirdetés kapcsán bárki írhat neked, akinek fiókja van, aki pedig még nincs a Kolóban, naponta legfeljebb három új beszélgetést kezdhet. A nem regisztráltakat a hirdetésen lévő beceneved nem vezeti a profilodhoz, a felhasználókat pedig csak egy szűkített profilhoz vezeti, az átírások előzményei nélkül.`,
      },
      {
        id: 31,
        pitanje: `Ki felel, ha a csere nem sikerül, és hogyan rendeződnek a viták?`,
        odgovor: `Az áruért, a szállításért és a megállapodásért ti ketten feleltek; az Alapítvány nem fél a cserében. Ezért a csere előtt egyeztessétek az áru állapotát, a határidőt, és azt, mi történik, ha valami nem jó.

Ha valami balul sül el, először próbáljátok meg egymás között rendezni. Ha megegyeztek, hogy valamit visszaadtok, a POEN egy új, ellenkező irányú átírással kerül vissza. Egyelőre az Alapítvány önkéntes, nem kötelező közvetítését is kérheted.

A profilodról kifogást nyújthatsz be az Alapítványhoz, az átírástól számított 30 napon belül. Ez nem közvetítés, hanem döntés a bejegyzésről: ha az Alapítvány érvényteleníti az átírást, a POEN teljes egészében visszakerül hozzád. A megegyezéssel nem rendezett vitát a bíróság dönti el.`,
      },
    ],
  },
  {
    id: "poen-zrno",
    naslov: "POEN és ZRNO",
    pitanja: [
      {
        id: 1,
        pitanje: `Mi a POEN, és van-e értéke dinárban?`,
        odgovor: `A POEN bejegyzés arról, mennyit adtál és mennyit kaptál. Csak a Protokoll nyilvántartásában létezik, és nem vihető ki a rendszerből.

Dinárban nincs értéke. A hirdetésben szereplő összeget te magad határozod meg, és a legtöbben abból az árból indulnak ki, amennyibe az adott dolog egyébként is kerül. Az Alapítvány csak akkor számol dinárban, amikor adományért vagy pártfogásért jegyez be POEN-t, egy dinár, egy POEN szabály szerint. Fordítva ez nem érvényes: a POEN nem váltható dinárra, az Alapítvány nem vásárolja vissza, és nem garantálja az értékét.`,
      },
      {
        id: 2,
        pitanje: `Pénzzé tehetem a POEN-t, vagy eladhatom pénzért?`,
        odgovor: `Nem. A POEN nem cserélhető dinárra, külföldi valutára vagy bármilyen más fizetőeszközre. Az Alapítvány nem vásárolja vissza és nem váltja át.

Amit megtehetsz: átírhatod másnak azért, amit adott neked, áruért, szolgáltatásért vagy tudásért (a Piacon is), vagy ZRNO-t jegyezhetsz be vele.

A POEN pénzért való eladását a Felhasználási feltételek tiltják, és felfüggesztéssel vagy kizárással jár. Az Alapítvány az ilyen cserékben nem közvetít és nem felel értük, minden átírás pedig véglegesen rögzítve marad a nyilvántartásban.`,
      },
      {
        id: 3,
        pitanje: `Lejár-e a POEN?`,
        odgovor: `Nem. A POEN a nyilvántartásodban marad, amíg át nem írod egy másik felhasználónak, vagy amíg nem törlöd a fiókodat.

A lejárat nincs örökre kizárva: a POEN „öregedésének” mechanizmusa, amely a felhalmozás helyett a forgást ösztönözné, a rendszer lényegi módosítása lenne. Erről a Felső Kolo döntene szavazással — az Alapítvány ezt önmagában nem vezetheti be.`,
      },
      {
        id: 4,
        pitanje: `Mi a ZRNO, és mire szolgál?`,
        odgovor: `A ZRNO a Protokoll nyilvántartásának egy, a POEN-től elkülönített bejegyzése: az összesen 1 000 000 egyike, amelyet POEN-nel jegyzel be az elszámolási együttható szerint. Az aktivált ZRNO szavazatot ad a rendszer szabályairól szóló döntésekben, a szabadot pedig leírhatod, és ekkor az együttható szerint POEN-t jegyeznek be neked. Akkor kapcsol be, amikor a bejegyzett hozzájárulás összesen eléri az 1 000 000 POEN-t.

ZRNO-t az jegyezhet be, aki a Kolóban van. A Kolo-tag a bejegyzéssel Kolo-őrző lesz. A Kolo-vendég bejegyezheti, de vendég marad, és nem aktiválhatja, amíg egy Kolo-tag meg nem erősíti.

Szavazatot csak az aktív ZRNO ad. Annyi szavazatod van, amennyi az aktív ZRNO-d négyzetgyöke: akinek százszor több ZRNO-ja van, annak tízszer több szavazata van. Így senki sem veheti át a döntéshozatalt felhalmozással. A szavazatodat csak egy másik Kolo-őrzőnek engedheted át.

A leírás nem ugyanannyi POEN-t ad vissza, és ezt nyíltan megmondjuk: az együttható addig változhatott, mindkét irányba. A saját bejegyzésed és leírásod nem mozdítja el. Ezért a ZRNO-t nem azért jegyzed be, hogy több POEN-t kapj, hanem mert szavazatot szeretnél a döntésekben.

A ZRNO nem írható át másnak, nem örökölhető, és senki sem fizet ki utána semmit.`,
      },
      {
        id: 40,
        pitanje: `Ez valami piramisjáték vagy kripto?`,
        odgovor: `Egyik sem.

Miért nem piramisjáték. A piramisjáték úgy működik, hogy az újonnan érkezők fizetnek, hogy a korábbiak nyerjenek. Itt a belépés nem kerül pénzbe, a POEN nem váltható dinárra, és nincs alattad szint: semmi sem áramlik felfelé. Amikor valakit megerősítesz vagy bevezetsz a Kolóba, fejenként 1000 POEN-t jegyeznek be neked és neki, egyszeri alkalommal, mindkettőtöknek ugyanannyit. Abból, amit az illető később tesz, neked semmi sem jár; mások hozzájárulása után nincs jutalék.

Miért nem kripto. A kriptovaluta blokklánc-hálózaton létezik, piaci ára van, és tőzsdén adják-veszik. A POEN az Alapítvány által vezetett nyilvántartás bejegyzése, nem tőzsdei token. Az Alapítvány nem adja el, és nem váltható dinárra.

Honnan jön a POEN. Senki sem jegyezhet be POEN-t saját magának. Kizárólag úgy keletkezik, hogy a Protokoll egy előre leírt szabály szerint bejegyzi, és minden bejegyzett POEN-nek pontosan ugyanakkora mínusz felel meg a Protokoll nyilvántartásában. Ezért a forgalomban lévő POEN mennyisége mindig pontosan megegyezik a bejegyzett hozzájárulások összegével. Semmi sem keletkezik a semmiből.

A POEN bejegyzés arról, mennyit adtál és mennyit kaptál, közelebb áll egy könyvelési tételhez, mint a pénzhez. Az érték az egymásnak segítő emberekben van, nem a spekulációban.`,
        link: { href: "/pravna-pozicija", label: "A KOLO alapjai" },
      },
      {
        id: 51,
        pitanje: `Mi történik, ha a rendszer összeomlik, vagy az Alapítvány megszűnik, mindent elveszítek?`,
        odgovor: `Legyünk őszinték: ha a rendszer egy nap leáll, a bejegyzésed már nem ér semmit mint cserelehetőség. Ez valóban veszteség. De nem pénzbeli veszteség, és íme, miért.

Az Alapítvány nem tartozik neked pénzzel, sem amíg a rendszer működik, sem ha megszűnik, mert a POEN nem váltható dinárra.

Amit már elcseréltél, az a tiéd marad. Minden, ami kézről kézre ment, valóban megtörtént, és ezt senki sem teszi semmissé. Ugyanez érvényes azokra az emberekre is, akiket megismertél.

Az Alapítványon senki sem gazdagodhat meg. Az Alapszabály szerint megszűnés esetén a megmaradt vagyon nem az alapítóké és nem senki másé magánszemélyként, hanem egy másik, azonos vagy hasonló célú alapítványnak, hagyatéki alapnak vagy egyesületnek adják át, elsőbbséget adva azoknak, amelyek a szolidáris gazdaság szellemében működnek. A rendszer megszüntetésével senki sem gazdagodhat meg.

A rendszer nélkülünk is folytatódhat. A kód, amelyen a KOLO fut, nyilvános és a GitHubon közzé van téve, bárki átveheti, elindíthatja és folytathatja. A szoftver AGPL-3.0, a tartalom CC BY-SA licenc alatt áll. Ha egy konkrét szervezet eltűnik, az eszköz és a tudás megmarad. A közjó nem szűnik meg egyetlen szervezet megszűnésével.`,
      },
      {
        id: 54,
        pitanje: `Az alapítói csatorna legfeljebb 2 400 000 POEN-t jegyez be az „alapítóknak” – nem a csúcs jegyez be magának pénzt?`,
        odgovor: `Nem. Az alapítói csatorna POEN-ben rögzíti azt a munkát, amelyet még a platform létrejötte előtt végeztek: a rendszer megtervezését, a szabályok megírását, a jogi és szervezési előkészítést, valamint az alapítók által személyesen viselt költségeket. Akkor nem volt hová feljegyezni, ezért utólag jegyzik fel. A költségeiket nem térítik meg: egyetlen dinárt sem kaptak vissza, csak egy bejegyzést ugyanabban a nyilvántartásban, mint mindenki más.

Öt alapító van, és ez a kör nem bővíthető.

A bejegyzés fokozatosan történik: egy 24 000 POEN-es lépést csak akkor jegyeznek be, amikor a rendszerben lévő POEN összmennyisége további 100 000-rel nő. Amikor a csatorna eléri a 2 400 000-et, véglegesen lezárul, és az alapítók részesedése onnantól csak csökken.

A nagyobb bejegyzés nem ad arányosan nagyobb hatalmat, mert a Felső Kolóban négyzetgyök szerint szavaznak.

A teljes bejegyzett összeg, a lépések száma és a határig hátralévő rész az „Alapítói hozzájárulás” oldalon szerepel. Az alapítónkénti részesedést, becenevekkel együtt, a Kolóban lévők látják.`,
      },
    ],
  },
  {
    id: "podrzi",
    naslov: "A KOLO támogatása",
    uvod: "Javakkal történő pártfogás működik; a pénzbeli pártfogás még nem indult el.",
    pitanja: [
      {
        id: 24,
        pitanje: `Kik a pártfogók, és mi a különbség az adományhoz képest?`,
        odgovor: `A pártfogók cégek, vállalkozók, egyesületek és bejegyzett mezőgazdasági gazdaságok vezetői, akik támogatják az Alapítvány munkáját. Egyelőre javakkal; a pénzbeli pártfogás még nem indult el.

A pártfogónak nincs fiókja. A POEN-t annak jegyzik be, aki a pártfogót bejegyezte és a bejelentést benyújtotta, neki pedig a Kolóban kell lennie. A javak értékének minden dinárjáért egy POEN-t jegyeznek be; kivétel az élelmiszer, amelynél az együttható a termelés módjától függ. A legkisebb bejelentés 10 000 dinár.

Minden pártfogó nyilvánosan szerepel a „Pártfogók” oldalon. Az adókat és a könyvelést a pártfogó maga intézi, és a platformról letölti az átadási igazolást.`,
      },
    ],
  },
  {
    id: "gazdinstva",
    naslov: "Gazdaságok",
    pitanja: [
      {
        id: 103,
        pitanje: `Mi a gazdaság a KOLO rendszerben, és miért fontos?`,
        odgovor: `A közösségben a legfontosabb, amit cserélnek, az élelmiszer. Minden kiló krumpli, liter tej vagy üveg méz, amelyet hazai termelőtől veszünk, köztünk marad, a belefektetett munkával és a termelő és a fogyasztó közötti bizalommal együtt.

A gazdaság olyan háztartás, amely élelmiszert vagy mezőgazdasági terméket állít elő, és kínál a Piacon. A gazdaság nem felhasználója a rendszernek, és nincs saját bejegyzése a Protokollban: tagjai mind a saját fiókjukról vesznek részt, a gazdasági hozzájárulást pedig minden tag személyes bejegyzésébe jegyzik be.

A jóváhagyott gazdaságok a hazai termelők térképén jelennek meg, így bárki láthatja, ki termel élelmiszert a településén vagy a környékén, és mit kínál.`,
        link: { href: "/gazdinstva", label: "A hazai termelők térképe" },
      },
      {
        id: 104,
        pitanje: `Szerepelnem kell a Mezőgazdasági Gazdaságok Nyilvántartásában?`,
        odgovor: `Nem. Ha van kerted, gyümölcsösöd, tyúkjaid, kaptáraid, vagy házi élelmiszert készítesz és kínálsz másoknak, a gazdaságot akkor is bejelentheted, ha nincs bejegyezve a nyilvántartásba. A feltételek a bejegyzett és a be nem jegyzett gazdaságra ugyanazok.

Ha be van jegyezve, a bejelentésbe beírod a mezőgazdasági gazdaság számát (BPG). Nyilvántartási kivonatot nem kell csatolni, a BPG pedig másoknak nem jelenik meg.`,
      },
      {
        id: 105,
        pitanje: `Hogyan jelenthető be a gazdaság, és mennyibe kerül?`,
        odgovor: `Gazdaságot bármely nagykorú felhasználó bejelenthet. A bejelentés ingyenes, és a személyes fiókból történik: Gazdaságok → Gazdaság bejelentése.

A bejelentésbe beírod a gazdaság nevét, a BPG-t vagy azt a jelölést, hogy a gazdaság nincs bejegyezve, a települést, a címet és a pontot a térképen, a szerepedet (gazdaságvezető vagy tag), annak leírását, hogy mit és hogyan termeltek, valamint a gazdaságvezető telefonszámát, illetve a sajátodat, ha a gazdaságvezetőnek nincs fiókja. Nyilatkozol, hogy az adatok pontosak. Ha a profilodon még nincs megadva családi és utónév, a bejelentés kéri; ez a profilodra kerül, nem a gazdaságra, és másoknak csak akkor jelenik meg, ha bekapcsolod a név megjelenítését.

Ezután legalább három élelmiszer- vagy mezőgazdasági termékhirdetést adsz fel a gazdaság nevében, és ha a gazdaságnak lehetnek tagjai, meghívod a gazdaság azon tagjait, akiket személyesen ismersz. Amikor minden kész, a bejelentést elküldöd az Alapítványnak átnézésre.

Jóváhagyás előtt az Alapítvány beszél a gazdaságvezetővel, telefonon vagy személyesen, hogy meggyőződjön arról, hogy a gazdaság létezik, és azt termeli, amit megadtak; a többi taggal nem beszél. Ezzel a beszélgetéssel nem lépsz be a Kolóba, és dokumentumokat sem kérnek benne. A telefonszámot csak az Alapítvány látja, csak erre a beszélgetésre használja, és törli, amikor a bejelentésről döntött; a számot azok listájához, akik szeretnék, ha valaki felhívná őket, külön kell megadni. Ha valami hiányzik, a bejelentést kiegészítésre visszaküldik, annak magyarázatával, hogy mit kell kiegészíteni.`,
      },
      {
        id: 106,
        pitanje: `Ki lehet a gazdaság tagja?`,
        odgovor: `A gazdaság tagja olyan felhasználó, aki állandóan vagy alkalmanként dolgozik a gazdaságban. Csak egy gazdaságnak lehet tagja.

A tagokat a gazdaság olyan tagja hívja meg, aki Kolo-tag, mégpedig olyan embereket, akiket személyesen ismer; a meghívottért az felel, aki meghívta. A meghívott elfogadja a meghívást, azzal a nyilatkozattal, hogy a gazdaságban dolgozik, és megadja a családi és utónevét. Az a gazdaság, amelyet Kolo-jelölt vagy Kolo-vendég jelentett be, csak akkor fogadhat tagokat, amikor őt egy Kolo-tag, illetve az Alapítvány megerősíti.

A gazdaságot a platformon azon tagjai kezelik, akik Kolo-tagok, valamint az, aki bejelentette. Az adatok pontosságáért egy személy felel: a bejegyzett gazdaság vezetője, illetve az, aki a bejelentést benyújtotta, ha a gazdaság nincs a nyilvántartásban.`,
      },
      {
        id: 107,
        pitanje: `Mekkora a gazdasági hozzájárulás, és mikor jegyzik be?`,
        odgovor: `Amikor az Alapítvány jóváhagyja a gazdaságot, a tagokat a csatlakozás sorrendjében illeti meg a POEN: az első tagot 5000, a másodiktól a hatodikig pedig fejenként 2000. Egytagú gazdaságnak összesen 5000, háromtagúnak 9000, hat- vagy többtagúnak 15 000 POEN jár.

A POEN-t akkor jegyzik be neked, amikor két feltételt teljesítesz: van olyan hirdetésed, amelyben kínálsz valamit, a gazdaság nevében vagy a sajátodban, és a Kolóban vagy. Addig a POEN képernyőn rögzített hozzájárulásként látod.

Gazdasági hozzájárulásod csak egy gazdaság után lehet.`,
      },
      {
        id: 108,
        pitanje: `Mit jelent a DOMAĆE jelölés a hirdetésen?`,
        odgovor: `Amikor a gazdaság tagja hirdetést tesz közzé, megválasztja, hogy a gazdaság nevében vagy személyes hirdetésként teszi-e közzé, például ha olyan szolgáltatást vagy tudást kínál, amely nem kapcsolódik a gazdasághoz.

A jóváhagyott gazdaság nevében közzétett hirdetés a DOMAĆE jelölést viseli, és a gazdaság profiljára vezet. A jelölés csak azt jelenti, hogy a hirdetést a rendszerhez csatlakozott gazdaság nevében tették közzé. Az Alapítvány nem ellenőrzi és nem szavatolja a felkínált jószág eredetét, minőségét és biztonságosságát; ezekért a hirdetés közzétevője felel.

A hirdetésben az összeget az határozza meg, aki a hirdetést közzéteszi. A cseréből származó POEN mindig annak a személyes bejegyzésébe kerül, aki a hirdetést közzétette; a gazdaságnak nincs közös bejegyzése.`,
      },
      {
        id: 109,
        pitanje: `Látszik-e a címem a térképen?`,
        odgovor: `Látszik. A jóváhagyott gazdaság a térképen egy pontként jelenik meg a pontos helyén, a névvel, a településsel, a leírással, a hirdetésekkel és a tagok becenevével együtt, a cím pedig a bejelentésben tett nyilatkozatod alapján jelenik meg. A megjelenítés a gazdasági hozzájárulás feltétele, és addig tart, amíg a gazdaság létezik. A pontot a térképre kattintva áthelyezheted.

A megjelenítés akkor szűnik meg, amikor a gazdaság megszűnik, például törléssel. Ekkor a tagoknak leírják a gazdasági hozzájárulást, akkor is, ha ezzel a bejegyzésük mínuszba kerül. A mínusz nem tartozás: az első beérkező POEN tölti fel. Törlés előtt látod, mennyit fognak leírni neked.`,
      },
      {
        id: 110,
        pitanje: `Mi történik, ha a gazdaságomat valaki más jelentette be?`,
        odgovor: `Jelezd az Alapítványnak. Egy idegen gazdaság bejelentése a tagjai tudta nélkül hamis nyilatkozat. Amikor az Alapítvány ezt megállapítja, a gazdaság megszűnik, a gazdasági hozzájárulást pedig mindenkinek leírják, aki tagja volt. A rendszerből csak azt zárják ki, aki a hamis nyilatkozatot tette, vagy tudott róla. Mindenki, akit ez érint, értesítést kap, és kifogást nyújthat be.`,
      },
    ],
  },
  {
    id: "zadruge",
    naslov: "Szövetkezetek",
    uvod: "A szövetkezeteket a szabályok előirányozzák, de még nem indultak el.",
    pitanja: [
      {
        id: 111,
        pitanje: `Mi a szövetkezet a KOLO rendszerben?`,
        odgovor: `A szövetkezet az a hely, ahol a szomszédok együtt veszik át és osztják el, amit megtermelnek: beviszed a kertedben termett krumplit, a szövetkezet POEN-t ír át neked, a krumplit pedig kiadja egy szövetkezeti tagnak vagy egy másik szövetkezetnek.

Jogilag ez a szövetkezetekről szóló törvény szerint nyilvántartásba vett szövetkezet, amely együttműködési szerződést köt az Alapítvánnyal, és egy településen működik. A szövetkezeti tagok irányítják. Az Alapítványnak nincs benne sem szavazata, sem részesedése.`,
      },
      {
        id: 112,
        pitanje: `Hogyan alakul szövetkezet a településemen, és ki lehet szövetkezeti tag?`,
        odgovor: `Egy településen az első szövetkezet akkor jegyezhető be a rendszerbe, amikor azon a településen legalább 50 ember van a Kolóban. Az alapításában az Alapítvány segít. A településed előrehaladását a „Szövetkezetek” oldalon látod; az a település számít a tiédnek, amelyet a fiókodban megadtál. Minden további szövetkezet ugyanazon a településen legalább öt szövetkezeti tagot igényel.

A szövetkezetet előbb a szövetkezetekről szóló törvény szerint nyilvántartásba kell venni, majd együttműködési szerződést köt az Alapítvánnyal.

Szövetkezeti tag csak az lehet, aki a Kolóban van, és akit a szövetkezet a saját szabályai szerint felvett, és csak egy szövetkezetben.`,
      },
      {
        id: 114,
        pitanje: `Hogyan zajlik a csere a szövetkezeten keresztül?`,
        odgovor: `Javat viszel a szövetkezetnek, például krumplit a kertedből. A szövetkezet azt a tagok nevében és javára veszi át elosztásra, és átvételkor POEN-t ír át neked a saját bejegyzéséből. Ez a POEN a tiéd: felhasználod a szövetkezetben, más felhasználóknál, vagy megtartod.

A szövetkezet a javat szövetkezeti tagnak vagy másik szövetkezetnek adja ki, és kiadáskor a POEN visszakerül a szövetkezet bejegyzésébe. Ugyanígy rögzíti a szövetkezet a felszerelése, gépei vagy földje használatát, a szolgáltatásokat és a közösségi feladatokat.

Az átvételért, a kiadásért és a munkáért járó POEN számát a szövetkezet határozza meg, saját szervein keresztül és saját szabályai szerint. Az Alapítvány ezt az összeget nem határozza meg, nem ajánlja és nem hagyja jóvá.`,
      },
    ],
  },
  {
    id: "programi",
    naslov: "Támogatási programok és közösségi feladatok",
    uvod: "A támogatási programokat és a közösségi feladatokat a szabályok előirányozzák, de még nem indultak el.",
    pitanja: [
      {
        id: 16,
        pitanje: `Mik a támogatási programok, és milyenek vannak?`,
        odgovor: `A támogatási programok azoknak szólnak, akiknek a közösségben való részvétele nem látszik az egyes adásokon és kapásokon keresztül. Még nem indultak el. Négy program van előirányozva:

• Anyák és a gyermek más elsődleges gondviselőinek támogatása; az összeg a gyermekek számától és életkorától függ.

• Idősek támogatása, 50 éves kortól; az összeg az életkorral nő.

• Diákok támogatása, felsőoktatási intézménybe nappali tagozatra beiratkozottaknak.

• Különleges támogatás, nehéz körülmények között élőknek (lásd a következő kérdést).

A jelentkezés a platformon keresztül történik, és mindenki számára nyitott, aki a Kolóban van, a Kolo-vendég számára is. Dokumentumokat nem kell csatolni: csak adatokat adsz meg, például a gyermek születési dátumát. Azt, hogy megfelelsz a feltételeknek, egy téged személyesen ismerő Kolo-tag, illetve az Alapítvány erősíti meg. A POEN-t ezután automatikusan jegyzik be, amíg a jelentkezés érvényes, az egyes tevékenységek bejelentése nélkül.

A megadott adatok nem nyilvánosak, csak a hozzájárulásoddal kezeljük őket, a hozzájárulást pedig bármikor visszavonhatod. Az összegek és a részletes feltételek a támogatási programokról szóló szabályzatban vannak.`,
      },
      {
        id: 18,
        pitanje: `Mi a Különleges támogatás, és hogyan lehet rá jelentkezni?`,
        odgovor: `A Különleges támogatás program a Kolóban lévő, nehéz körülmények között élő embereknek szól. Két jogcíme van.

Az első a csökkent képesség: az illetékes szerv határozata van a fogyatékosságodról, vagy betegség miatt nem tudsz részt venni, vagy ebben lényegesen korlátozott vagy. Ha az érintett személy nagykorú és a Kolóban van, a jog őt illeti; ha nincs a Kolóban, vagy kiskorú, a jogot az gyakorolja, aki gondoskodik róla, illetve a szülő.

A második az otthon elvesztése: természeti csapásban, tűzben, árvízben vagy kényszerű kitelepítés miatt elvesztetted az otthonodat vagy a megélhetéshez szükséges vagyonodat. Ez a jogcím az eseménytől számított tizenkét hónapig tart.

A jelentkezéskor csak azt kérjük, hogy a határozat létezzen, a tartalmát, a fokozatot vagy a diagnózist nem. Betegség és az otthon elvesztése esetén a bizonyíték a nyilatkozatod, egy téged személyesen ismerő Kolo-tag, illetve az Alapítvány megerősítésével.

A Kolóban lévők látják, hogy Különleges támogatást kapsz, és mennyit, de azt nem, hogy milyen jogcímen. A jogcímet te látod, és az a személy az Alapítványnál, aki a jelentkezést feldolgozza.`,
      },
      {
        id: 20,
        pitanje: `Részt vehetek egyszerre több programban?`,
        odgovor: `Igen, ha több program feltételeinek is megfelelsz; például egy anya, aki egyetemre jár. Minden programra külön kell jelentkezni.

A támogatási programok és a közösségi feladatok közös napi keretet használnak, amely attól függ, mennyit adnak és kapnak egymástól az emberek a közösségben. Ha ez kevés, az összegek is kisebbek; ha senki sem ad és kap semmit, nincs keret.`,
      },
      {
        id: 19,
        pitanje: `Mik a közösségi feladatok?`,
        odgovor: `A közösségi feladatok olyan munkák, amelyekből mindenkinek haszna van, és amelyek egyébként láthatatlanok maradnának: önkéntesség, idősek gondozása, közös tevékenységekben végzett munka. Még nem indultak el.

Minden egy közzétett feladaton keresztül történik: valaki közzéteszi, valaki, aki a Kolóban van, jelentkezik és elvégzi, a végrehajtást megerősítik, és csak ekkor jegyeznek be POEN-t. Kezdetben a feladatokat az Alapítvány teszi közzé, és ő erősíti meg a végrehajtást, amikor pedig a közösség elkezd dönteni, a Felső Kolo és a Kolo-őrzők is.

Óradíj nincs. A feladat mellett szerepel a javasolt POEN-összeg, de hogy mennyit jegyeznek be, az attól függ, mennyi hozzájárulás van aznap.`,
      },
      {
        id: 64,
        pitanje: `Ez munka? Van jövedelmem, szerződésem vagy garantált havi összegem?`,
        odgovor: `Nem. A feladatokat magad választod, a saját tempódban dolgozol, és bármikor visszaléphetsz.

Az összeg nem garantált: a javasolt POEN a napi keret elosztásában használt súly, így hogy mennyit jegyeznek be, az attól függ, mennyi hozzájárulás van aznap. Ami aznap nem fér bele a keretbe, nem kerül át másnapra.`,
      },
    ],
  },
  {
    id: "porezi-legalnost",
    naslov: "Adó és jogszabályok",
    pitanja: [
      {
        id: 47,
        pitanje: `Megerősítette-e valamelyik szabályozó (NBS, adóhivatal, Biztos), hogy ez legális, vagy csak az Alapítvány állítja?`,
        odgovor: `Nem. Egyetlen szerv sem adott ki véleményt a KOLO rendszerről, és mi sem kérünk ilyet előre. A rendszer így működik: a POEN nem váltható dinárra, pénz csak az Alapítványhoz érkezik, adományként a számlára, és az Alapítvány nem kezel mások pénzét. Ha egy szerv kérdést tesz fel, válaszolunk neki, és ha szükséges, megváltoztatjuk, amit a rendszer tesz.

A személyes adatok védelme ügyében mindig jogod van a közérdekű információk és a személyes adatok védelméért felelős biztoshoz fordulni.`,
        link: { href: "/pravna-pozicija", label: "A KOLO alapjai" },
      },
      {
        id: 48,
        pitanje: `Rendszeresen eladom a fölösleget (méz, pálinka, befőtt), vagy kézműves szolgáltatást nyújtok – kell-e számla, ÁFA vagy bejegyzett tevékenység? Ki viseli az adót?`,
        odgovor: `A KOLO nem számít fel neked adót, és nem állít ki számlát a nevedben. Az általad kínált árukra és szolgáltatásokra ugyanazok a jogszabályok vonatkoznak, mint a platformon kívül: ha egyébként számlát állítasz ki, itt is kiállítod. Ha rendszeresen kínálsz árut vagy szolgáltatást, kérj tanácsot egy könyvelőtől.

Egyes javakra külön jogszabályok is vonatkoznak a termelésről, a forgalomról és a reklámozásról, különösen az alkoholos italokra. Ezek itt is érvényesek, mennyiségtől függetlenül. A pálinkáról és a borról külön kérdés szól.

Az adókötelezettségeidet magad intézed, ugyanúgy, mint a KOLO-n kívül. Az áruért, a szállításért és a megállapodásért te és a másik fél feleltek; az Alapítvány nem fél a cserében.`,
      },
      {
        id: 123,
        pitanje: `Kínálhatok-e házi pálinkát vagy bort a Piacon?`,
        odgovor: `A pálinka és a bor nincs megtiltva a Piacon, de a KOLO egyetlen rájuk vonatkozó jogszabályt sem változtat meg: az alkoholos italokra ugyanazok a termelésre, forgalomra, jövedéki adóra és reklámozásra vonatkozó jogszabályok érvényesek, mint a platformon kívül.

Aki termelőként be van jegyezve, ugyanúgy kínálja őket, mint bárhol máshol: eredeti csomagolásban, címkével és jövedéki zárjeggyel. A saját szükségletre előállított pálinka és bor forgalmazását a jogszabályok nem teszik lehetővé, kis mennyiségben sem.

Az alkoholos italt kínáló hirdetés ugyanúgy jelenik meg, mint bármely más. Amikor az Alapítvány megállapítja, hogy a hirdetés alkoholos italt kínál, megjelöli, és erről értesít. Az ilyen hirdetés után nem jár az első hirdetésért járó hozzájárulás, nem számít bele a gazdaság hirdetései közé, és nem kap DOMAĆE jelölést. Az Alapítvány nem ellenőrzi, hogy a kínáló be van-e jegyezve; azért, amit kínál, a kínáló felel.

A saját esetedről kérdezd az Adóhivatalt, illetve a mezőgazdaságért felelős minisztériumot.`,
      },
      {
        id: 49,
        pitanje: `Befolyásolja-e a KOLO rendszerben való részvétel és a POEN a nyugdíjamat vagy a szociális juttatásaimat?`,
        odgovor: `Az Alapítvány nem fizet ki neked pénzt, és a POEN nem váltható dinárra. Hogy ezt hogyan ítéli meg az a szolgálat, amely a nyugdíjadat vagy a juttatásodat folyósítja, azt ő dönti el; ha nem vagy biztos benne, kérdezd a Nyugdíj- és Rokkantbiztosítási Alapot (PIO) vagy egy könyvelőt.

Amit a rendszeren kívül dinárban szedsz be, az a saját tevékenységed.`,
      },
    ],
  },
  {
    id: "zastite",
    naslov: "Védelmek és irányítás",
    pitanja: [
      {
        id: 26,
        pitanje: `Ki ellenőrzi a KOLO-t?`,
        odgovor: `Most minden döntést a KOLO Alapítvány hoz, az Igazgatótanácson keresztül. Amikor a bejegyzett hozzájárulás összesen eléri az 1 000 000 POEN-t, bekapcsol a Felső Kolo, amelyben a Kolo-őrzők szavaznak. Ettől kezdve a szabályokról hozott döntéseit az Igazgatótanács elfogadja és végrehajtja. Csak akkor utasíthatja el őket, ha ellentétesek a törvénnyel vagy az Alapszabállyal, vagy túllépik a Felső Kolo hatáskörét, és ezt nyilvánosan és indoklással teszi. A dináreszközökről a Felső Kolo ajánlásokat tesz, amelyekre az Igazgatótanács indoklással válaszol.`,
      },
      {
        id: 27,
        pitanje: `Mi akadályozza meg, hogy az adminisztrátor vagy az alapítók visszaéljenek?`,
        odgovor: `Több dolog, amelyek együtt működnek.

Senki sem hozhat létre POEN-t a semmiből: minden bejegyzésnek pontosan ugyanakkora mínusz felel meg a Protokoll bejegyzésében, így az összes bejegyzés összege mindig nulla.

A Protokoll nem tetszés szerint dönt. Mindent előre közzétett szabályok szerint jegyez be, a kód pedig nyilvános, és bárki ellenőrizheti.

Az előzmények nem írhatók át: minden helyesbítés új bejegyzéssel történik, és ezt a Kolóban lévők látják.

Amikor bekapcsol a Felső Kolo, a szabályokról a Kolo-őrzők döntenek, az Igazgatótanács pedig végrehajtja döntéseiket.`,
      },
      {
        id: 28,
        pitanje: `Mi a Felső Kolo, és mikor kapcsol be?`,
        odgovor: `A Felső Kolo az a testület, amelyben a Kolo-őrzők a rendszer szabályairól döntenek. Nem választják: a Kolo-őrző akkor kerül be, amikor ZRNO-t aktivál, és akkor lép ki, amikor már egyetlen ZRNO-ja sem aktív.

Magától kapcsol be, amikor a bejegyzett hozzájárulás összesen eléri az 1 000 000 POEN-t. Addig a döntéseket az Alapítvány hozza. Ezután a szabályok módosításáról és a programokról a Felső Kolo dönt, az Igazgatótanács pedig végrehajtja a döntéseit.

A szavazás négyzetgyök szerint történik: annyi szavazatod van, amennyi az aktív ZRNO-d négyzetgyöke, így 100 ZRNO 10 szavazatot ad, 10 000 ZRNO pedig 100-at. Így a döntést inkább a részvétel szélessége viszi, mint a felhalmozás.

Javaslatot bárki benyújthat, aki a Kolóban van. Akkor szavaznak róla, ha legalább egy Kolo-őrző támogatja; az Alapítvány nem dönt arról, hogy lesz-e szavazás.`,
      },
    ],
  },
  {
    id: "sporovi",
    naslov: "Jogviták és a szabályok megsértése",
    pitanja: [
      {
        id: 32,
        pitanje: `Mi történik, ha valaki nem tartja be a szabályokat?`,
        odgovor: `A rendszernek tartós emlékezete van: minden átírás becenév alatt rögzítve marad, és a Kolóban lévők látják, így a rossz viselkedés látható marad.

Az Alapítvány ideiglenesen felfüggesztheti a fiókot (legfeljebb 30 napra, a felhasználó azon jogával, hogy tájékoztassák az okokról, és nyilatkozhasson), vagy súlyosabb szabályszegés esetén kizárhatja a felhasználót.

A kizárt felhasználó elveszíti a hozzáférést, a POEN-t és a ZRNO-t a Protokoll javára leírják, a személyes adatokat törlik, a becenevet pedig semleges jelölés váltja fel.`,
      },
      {
        id: 33,
        pitanje: `Nyújthatok be kifogást az Alapítvány döntése ellen?`,
        odgovor: `Igen. Kifogást a profiljáról bármely felhasználó benyújthat, a Kolóba való belépés előtt is: cseréhez kapcsolódó átírás ellen, közös beszerzésből kapott rész miatt, utalvány miatt, a Kolóba való belépésről hozott döntés ellen, felfüggesztés és kizárás ellen, programmal kapcsolatos döntés ellen, a gazdaságról, annak megszűnéséről és a leírásról hozott döntés ellen, eltávolított hirdetés miatt, magáról szóló pontatlan adat miatt, és az Alapítvány minden más, rá vonatkozó döntése ellen.

Az Alapítványnak 30 napon belül, indoklással kell döntenie a kifogásról.

Egyszerre legfeljebb három azonos fajtájú nyitott kifogásod lehet.`,
      },
    ],
  },
  {
    id: "privatnost-izlazak",
    naslov: "Magánélet és kilépés",
    pitanja: [
      {
        id: 34,
        pitanje: `Kik látják a becenevemet és az átírásaimat?`,
        odgovor: `Attól függ, ki nézi.

A fiók nélküli látogató a rendszer összesített számait és a Piac hirdetéseit látja, az egyes átírások nélkül.

A Kolo-jelölt az átírások összegét és idejét látja, a felek beceneve és az egyenlegek nélkül. Mások profilját szűkítve látja: becenév, kép, település, ha meg van jelenítve, státusz, hirdetések és az ajánlások száma.

Aki a Kolóban van, látja a beceneveket, minden átírást a felek becenevével, az egyenlegeket és a profilokat.

Az adományok listáját a Kolo-jelöltek és a Kolóban lévők ugyanúgy látják: a nyilvános adományozó nevét, az összeget és a dátumot, becenév nélkül.

A Piacon lévő hirdetést (leírás, POEN-ben kifejezett összeg, település, becenév) mindenki látja. Az elérhetőséget és az előzményekre mutató linket csak a Kolóban lévők látják.`,
      },
      {
        id: 121,
        pitanje: `Ki látja a számomat, amikor azt kérem, hogy valaki hívjon fel?`,
        odgovor: `A listát csak a Kolo-tagok látják. A nevet és a számot egy Kolo-tag nyitja meg egy kattintással, legfeljebb tíz percre, és amíg nála nyitva van, más nem látja. Az Alapítvány rögzíti, ki nyitotta meg az adataidat. Ezt a bejegyzést csak az Alapítvány látja, a platformon keresztül nem exportálható, te pedig kérésre megkapod a privatnost@ekolo.rs címen. A kérés, a név és a szám törlődik a listáról, amikor belépsz a Kolóba, amikor visszavonod a hozzájárulásodat, vagy amikor megszünteted a fiókodat.`,
      },
      {
        id: 56,
        pitanje: `Felismerhet-e valaki az átírások összegéből és idejéből?`,
        odgovor: `Igen. A becenév nem tesz láthatatlanná: az átírások összege, ideje és gyakorisága közvetve elárulhatja, ki vagy, különösen kis közösségben, ahol az emberek ismerik egymást. A becenév alatti bejegyzés a rendszer része, és nem kapcsolható ki.

Ami véd: a neved egyetlen POEN-bejegyzésben sem szerepel. A fiók nélküli látogató csak összesített számokat lát, az egyes átírásokat becenevekkel csak a Kolóban lévők látják. Az e-mail-cím és a megerősítések hálózata soha nem nyilvános.

Rajtad múlik, hogy a beceneved ne tartalmazzon olyan adatot, amely elárulna.`,
      },
      {
        id: 35,
        pitanje: `Hogyan védik a magánszférámat?`,
        odgovor: `Csak a működéshez szükséges adatokat gyűjtjük; ez a KOLO egyik alapja. A Kolóba egy téged ismerő emberen keresztül, dokumentumok nélkül lépsz be, a platform pedig csak azt rögzíti, hogy a megerősítés megtörtént.

Az Alapítvány nem adja el az adatokat, és nem osztja meg harmadik felekkel azok saját céljaira. Az adatokat csak az infrastruktúra-szolgáltatók kezelik az Alapítvány nevében, akiket az Adatvédelmi szabályzat felsorol, az illetékes szerveknek pedig csak akkor adjuk át, ha a törvény előírja.

Az adataidat bármikor letöltheted. A fiók törlésével a személyes adatok törlődnek, a számszerű előzmények pedig semleges jelölés alatt megmaradnak.`,
      },
      {
        id: 78,
        pitanje: `Hol vannak a szerverek, és átlépik-e az adataim Szerbia határát?`,
        odgovor: `Az alkalmazás és az adatbázis az Európai Unióban, Frankfurtban van. Az Európai Unió szerepel azon államok listáján, amelyek megfelelő szintű adatvédelmet biztosítanak.

Az infrastruktúra szolgáltatóinak székhelye az Amerikai Egyesült Államokban van, így onnan támogatás és karbantartás céljából hozzáférés lehetséges. Az Amerikai Egyesült Államokban kezelik az általad feltöltött képeket, a platform által küldött e-maileket, és csak a hozzájárulásoddal a látogatottsági adatokat. Az adatfeldolgozók listája az Adatvédelmi szabályzatban van.

A jogaid (betekintés, helyesbítés, törlés, adathordozhatóság és panasz a Biztosnál) ugyanazok, bárhol vannak is a szerverek.`,
      },
      {
        id: 36,
        pitanje: `Hogyan lépek ki a rendszerből?`,
        odgovor: `A fiókodat bármikor törölheted, a profilbeállításokból. Előtte átírhatod a POEN-edet valaki másnak. Törléskor minden ZRNO-t leírnak, a megmaradt POEN-t pedig érvénytelenítik.

A személyes adatok törlődnek: az e-mail-cím, a családi és utónév, minden, amit magad adtál meg, és a hirdetések. A becenevet semleges jelölés váltja fel, az átírások számszerű előzményei pedig megmaradnak, hogy a nyilvántartás összege pontos maradjon. Az Alapítvány megtartja a fiók belső azonosítóját, ezért ezek a bejegyzések továbbra is személyes adatnak minősülnek.

A nyílt licencek alatt közzétett kód és tartalom továbbra is a te szerzőségedet viseli.`,
      },
      {
        id: 37,
        pitanje: `Mi történik a POEN-nel halál esetén, örökölhető-e?`,
        odgovor: `Nem. A felhasználó halálakor a fiók megszűnik, a POEN-t és a ZRNO-t pedig a Protokoll javára leírják; nem örökölhetők.`,
      },
    ],
  },
  {
    id: "tehnika",
    naslov: "Technika és nyílt kód",
    pitanja: [
      {
        id: 71,
        pitanje: `Milyen a biztonsági modell? Blockchain?`,
        odgovor: `Nem blockchain. A nyilvántartást a Protokoll vezeti, az Alapítvány által fenntartott infrastruktúrán. A döntéshozatal idővel az alapítóktól a közösséghez kerül át, de a nyilvántartás egy helyen marad.

A POEN nem hamisítható: minden bejegyzett POEN-nek pontosan ugyanakkora mínusz felel meg a Protokoll bejegyzésében, a rendszeres automatikus ellenőrzések pedig megerősítik, hogy az összes bejegyzés összege nulla. Még az adminisztrátor sem adhat kézzel POEN-t senkinek a közzétett szabályokon kívül.

Az előzmények nem írhatók át: a helyesbítések ellenkező irányú új bejegyzéssel történnek, az adminisztrátori műveleteket pedig naplózzuk.

Ez a szoftverbe épített szabály, nem pedig olyan kriptográfiai garancia, amilyet egy nyilvános blockchain nyújt. Ezért van adattitkosítás, rendszeres, elkülönített helyeken tárolt biztonsági mentés, és nyílt kód, amelyet bárki átnézhet.`,
      },
      {
        id: 80,
        pitanje: `Hol van a nyilvános kód, és magam is futtathatom?`,
        odgovor: `A teljes forráskód nyilvános a GitHubon: https://github.com/alvaserbia-prog/kolo-platform-izvor

Átnézheted, letöltheted, és futtathatod a saját példányodat. Az AGPL-3.0 licenc ezt egy feltétellel engedi meg: ha a példányodat nyilvános szolgáltatásként indítod el, a saját kódodat is közzé kell tenned, minden módosítással együtt, ugyanazon licenc alatt. Az indítási útmutatók a README és a .env.example fájlokban vannak.

A kódhoz való hozzájárulásokat a hozzájárulás eredetéről szóló aláírással fogadjuk, amelyet a CONTRIBUTING fájl ír le. Az ilyen munkáért a POEN-t a közösségi feladatokon keresztül jegyzik majd be, amikor azok elindulnak.

A dokumentáció és a szövegek CC BY-SA 4.0 licenc alatt állnak.`,
      },
    ],
  },
];
