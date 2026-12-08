/**
 * Brojač razmena — donji prag, na jednom mestu.
 *
 * „Razmena" u javnim pokazateljima (naslovna, početna, /sistem) nije zaseban
 * zapis nego prepis POEN-a između dva korisnička zapisa (`TRANSFER`). Bez donjeg
 * praga taj brojač meri i simbolične prepise od jednog POEN-a, pa broj na ekranu
 * prestaje da govori o razmeni dobara — a to je jedino zbog čega tamo i
 * stoji.
 *
 * 🔴 Prag se meri PO PREPISU, ne po zbiru sa istim čovekom: pet prepisa od po
 * 50 POEN nisu jedna razmena od 250, nego pet sitnih koje brojač ne prihvata.
 *
 * 🔴 Ovo je DRUGI prag od `MIN_IZNOS_TRANSAKCIJE` (1.000 POEN) u
 * `doprinos-razmeni-pravila.ts` i ne spajaju se: tamo se odlučuje da li se
 * čoveku upisuje POEN po lestvici nekadašnjeg čl. 40b (putanja ukinuta setom 4.8.0), ovde se samo broji šta se prikazuje.
 * Lestvica nagrađuje, brojač meri — pragovi im se mogu i razići.
 *
 * 🟡 Prepis ispod praga se ne poništava, ne skriva i ne gubi: stoji u istoriji
 * novčanika obe strane i u `/api/javno/feed`. Iz brojača razmena i iz zbira
 * „Razmenjeno POENA" (`/sistem`, isti uslov) izlazi samo kao stavka koja se broji.
 *
 * 🟢 Preuzimanje vaučera je takođe razmena (odluka vlasnika 07.12.2026): imalac za
 * dobro daje POEN, koji se pri preuzimanju poništava. Nije `TRANSFER` (POEN ide
 * Protokolu, tipom `PONISTENJE_VAUCER`/`PONISTENJE_VAUCER_LANAC`), pa ne ulazi u
 * `USLOV_RAZMENE`, nego se broji po vaučeru — `USLOV_RAZMENE_VAUCEROM` i
 * `USLOV_RAZMENE_VAUCEROM_LANCA`, zbir u `protokol/razmene-vaucerom.ts`. Broji se u
 * javnim pokazateljima (naslovna, `/sistem`, pokazatelji sistema), a NE u dnevnom
 * limitu: tamo je razmena po aktu prepis između dva korisnika (operativni čl. 20 st. 2
 * t. 1), ni u potvrdi posle razmene, nadzoru i proverama — oni čitaju par korisnika.
 *
 * Fajl je namerno bez ijednog `import`-a i bez Prisme (pravilo 9) — uvoze ga
 * serverske stranice koje same pišu upit.
 */

/**
 * Kandidat Kola uz zapis razmene vidi pseudonime strana, bez stanja zapisa (Pravilnik
 * čl. 56 st. 2; set 5.3.2, odluka vlasnika O4). Zapis razmene je prepis (`TRANSFER`)
 * između dva korisnička zapisa; zapisi Protokola i ostali tipovi ostaju mu bez strana.
 * Zapis u kome je strana dete ne stiže ni do ovog pitanja (`BEZ_DECE` u upitu).
 */
export function straneVidiKandidat(type: string, odKorisnika: boolean, kaKorisniku: boolean): boolean {
  return type === "TRANSFER" && odKorisnika && kaKorisniku;
}

/** Najmanji prepis koji brojač razmena prihvata kao razmenu. */
export const MIN_POEN_RAZMENE = 100;

/**
 * Uslov po kome se prepis broji kao razmena. Ide u SVAKI upit koji javno
 * prikazuje broj razmena ili njihov spisak — spaja se spread-om, da uslov ostane
 * jedan i kad upit ima svojih (npr. `createdAt` za „danas", `BEZ_DECE` za spisak).
 */
export const USLOV_RAZMENE = {
  type: "TRANSFER" as const,
  amount: { gte: MIN_POEN_RAZMENE },
  // 🔴 Razmena je prepis između DVA ČLANA. Gašenje naloga, lažna verifikacija i
  // brisanje dečjeg naloga su do 06.10.2026. vraćali POEN Protokolu tipom `TRANSFER`
  // (od tada `PONISTENJE_ZAPISA`), pa je brisanje jednog profila dodalo dve
  // „razmene". Zatečeni redovi se ne prepravljaju — ovaj uslov ih drži van brojača. Ključ je `NOT`, a ne `fromWalletId`/`toWalletId`, jer upiti
  // koji ovo spajaju spread-om svoje uslove po novčanicima nose u `AND`.
  // `"banka-singleton"` = `PROTOKOL_WALLET_ID`; fajl je namerno bez importa.
  NOT: [{ fromWalletId: "banka-singleton" }, { toWalletId: "banka-singleton" }],
};

/**
 * Tipovi zapisa o poništenju pri uzimanju vaučera. Isti tip nosi i poništenje za
 * nepreuzete delove u programu, odnosno lancu, pa tip sam nije dovoljan: zapis je
 * razmena vaučerom tek kad ga vaučer nosi kao `ponistenjeTxId` (uslovi ispod).
 */
export const TIPOVI_RAZMENE_VAUCEROM = ["PONISTENJE_VAUCER", "PONISTENJE_VAUCER_LANAC"] as const;

/** Da li je zapis u spisku razmena uzimanje vaučera (strana primaoca je vaučer, ne lice). */
export function jeRazmenaVaucerom(type: string): boolean {
  return (TIPOVI_RAZMENE_VAUCEROM as readonly string[]).includes(type);
}

/**
 * Vaučer pokroviteljstva dobrima (`Vaucer`) koji se broji kao razmena: uzet uz
 * poništenje POEN-a (`ponistenjeTxId`), a poništenje nije ispravljeno (`ispravkaTxId`;
 * raskid po neizvršenju, nabavke čl. 35). Iskorišćen i istekao vaučer ostaju razmena:
 * POEN je dat za dobro. Gašenje naloga vraća uzet vaučer u slobodan i briše
 * `ponistenjeTxId`, pa ga brojač više ne vidi. Iznos je `ponisteno` (broj POEN-a
 * poništen pri uzimanju). Prag `MIN_POEN_RAZMENE` se ne primenjuje: on odvaja simbolične
 * prepise, a vaučer glasi na dobro iz ugovora.
 */
export const USLOV_RAZMENE_VAUCEROM = {
  ponistenjeTxId: { not: null },
  ispravkaTxId: null,
};

/**
 * Vaučer programa, odnosno lanca (`LanacVaucer`), isto. Vaučer prenet sa neispravne
 * partije (`PRENET`) se ne broji: novi vaučer nosi isto poništenje (`ponistenjeTxId`),
 * pa bi se ista razmena brojala dvaput. Poništenje za nepreuzete delove
 * (`PONISTENJE_VAUCER_LANAC` bez vaučera) nije preuzimanje vaučera i ne ulazi.
 */
export const USLOV_RAZMENE_VAUCEROM_LANCA = {
  ...USLOV_RAZMENE_VAUCEROM,
  status: { not: "PRENET" as const },
};
