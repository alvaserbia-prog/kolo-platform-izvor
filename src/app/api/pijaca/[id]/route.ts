import { NextRequest, NextResponse } from "next/server";
import { probajEvidentiratiDomacuHranu, probajPoslatiNaPregled, smeOznakaDomaceHrane } from "@/lib/protokol/domaca-hrana";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sacuvajNaR2, obrisiSaR2, r2Konfigurisan } from "@/lib/skladiste";
import { MAX_PO_SLICI, MAX_SLIKA } from "@/lib/slika-upload";
import { parsirajCenu } from "@/lib/cena-oglas";
import { jeKategorija } from "@/lib/kategorije";
import { razresiMesto, PORUKA_MESTO_IZ_SPISKA } from "@/lib/naselje";
import { MAX_MESTA_OGLASA, procitajDodatnaMesta } from "@/lib/mesta-pravila";
import { upisiMestoSaOglasa } from "@/lib/mesto-sa-oglasa";
import { smeDaPostaviOglas, zabeleziDoprinos } from "@/lib/protokol/doprinos-sadrzaju";
import { smeProsireno } from "@/lib/dozvole";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

const MAX_IMAGES = MAX_SLIKA;
const MAX_SIZE = MAX_PO_SLICI;

// GET /api/pijaca/[id] — jedan oglas
// Pregled oglasa je javan (Uslovi čl. 17 st. 2), ali kontakt oglašivača (telefon)
// vidi samo verifikovani korisnik.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const listing = await prisma.marketplaceListing.findUnique({
    where: { id },
    include: {
      seller: { select: { pseudonim: true, verified: true } },
    },
  });
  if (!listing) return await greska("Oglas nije pronađen.", 404);

  // Trag uklanjanja se ne prosipa u javni odgovor: razlog je saopštenje vlasniku
  // (Uslovi čl. 29 st. 2), a ne podatak o kom se obaveštava svet. `uklonioId`
  // ne izlazi nikome — ko je odlučio je stvar audit loga, ne javnog API-ja.
  const { uklonjenRazlog, uklonioId: _uklonioId, seller: _seller, ...javno } = listing;
  const jeVlasnik = listing.sellerId === session?.user?.id;

  return NextResponse.json({
    listing: {
      ...javno,
      seller: {
        pseudonim: listing.seller.pseudonim,
        verified: listing.seller.verified,
      },
      phone: session?.user?.verified ? listing.phone : null,
      uklonjenRazlog: jeVlasnik ? uklonjenRazlog : null,
    },
  });
}

// PATCH /api/pijaca/[id] — uredi ili deaktiviraj oglas (samo prodavac)
// Prima multipart/form-data ili application/json (za deaktivaciju)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);

  const { id } = await params;
  const listing = await prisma.marketplaceListing.findUnique({ where: { id } });
  if (!listing) return await greska("Oglas nije pronađen.", 404);
  if (listing.sellerId !== session.user.id)
    return await greska("Nemaš pravo da menjaš ovaj oglas.", 403);

  const contentType = req.headers.get("content-type") ?? "";

  // Arhiviranje i vraćanje iz arhive dolaze kao JSON. U arhivi su oglasi koje je
  // oglašivač sam sklonio (EXPIRED) i zatečeni razmenjeni (RAZMENJEN).
  if (contentType.includes("application/json")) {
    const body = await req.json();
    if (body.akcija === "deaktiviraj") {
      if (listing.status !== "ACTIVE") return await greska("Oglas nije aktivan.", 400);
      await prisma.marketplaceListing.update({ where: { id }, data: { status: "EXPIRED" } });
      return NextResponse.json({ ok: true });
    }
    if (body.akcija === "aktiviraj") {
      // 🔴 Oglas koji je uklonila Fondacija (UKLONJEN) se ne vraća — uklanjanje je
      // njena odluka (Uslovi čl. 29 st. 2), ne oglašivačeva arhiva.
      if (listing.status !== "EXPIRED" && listing.status !== "RAZMENJEN")
        return await greska("Ovaj oglas ne može da se vrati iz arhive.", 400);
      // Vraćen oglas ponovo stoji na Pijaci, pa prolazi ISTE uslove objave kao
      // nov (POST /api/pijaca): nov član ima najviše tri aktivna oglasa i samo
      // ponudu — inače bi se arhiva koristila da se zaobiđe kapa.
      const korisnik = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { verified: true },
      });
      if (!korisnik) return await greska("Nalog ne postoji.", 401);
      const punaPravaObjave = smeProsireno({ verified: korisnik.verified });
      const smem = smeDaPostaviOglas({
        verifikovan: punaPravaObjave,
        oglas: {
          tip: listing.tip,
          title: listing.title,
          description: listing.description,
          category: listing.category,
          location: listing.location,
          images: listing.images,
        },
      });
      if (!smem.ok) return await greska(smem.razlog, smem.status);
      // Menja se samo status; zatečeni `razmenjenoAt`/`primalacId` ostaju kao zapis.
      await prisma.marketplaceListing.update({ where: { id }, data: { status: "ACTIVE" } });
      // Vraćen oglas može da bude treći oglas domaće hrane. Ne baca.
      await probajPoslatiNaPregled(session.user.id);
      return NextResponse.json({ ok: true });
    }
    return await greska("Nepoznata akcija.", 400);
  }

  if (listing.status !== "ACTIVE")
    return await greska("Oglas nije aktivan.", 400);

  // Izmena oglasa dolazi kao multipart/form-data
  try {
    const fd = await req.formData();

    const title = (fd.get("title") as string)?.trim();
    const description = (fd.get("description") as string)?.trim() ?? "";
    const priceRaw = fd.get("price") as string;
    const cenaDoRaw = fd.get("cenaDo") as string;
    const cenaTipRaw = fd.get("cenaTip") as string;
    const location = (fd.get("location") as string)?.trim() ?? "";
    const phone = (fd.get("phone") as string)?.trim() ?? "";
    const keepRaw = (fd.get("keepImages") as string) ?? "[]";

    if (!title || title.length < 3)
      return await greska("Naslov mora imati najmanje 3 znaka.", 400);
    if (title.length > 120 || description.length > 4000 || location.length > 80 || phone.length > 40)
      return await greska("Neko polje premašuje dozvoljenu dužinu.", 400);
    // Novo mesto mora biti JEDNO naselje iz šifarnika; zatečena vrednost oglasa
    // upisanog dok je polje bilo slobodan tekst se propušta neizmenjena, da izmena
    // cene ili slika ne padne zbog stare lokacije.
    let mesto: string | null = null;
    if (location) {
      mesto = location === listing.location ? location : razresiMesto(location);
      if (!mesto) return await greska(PORUKA_MESTO_IZ_SPISKA, 400);
    }
    // Dodatna mesta se menjaju samo kad ih obrazac šalje (oznaka „dodatnaMestaPoslato").
    let dodatnaMesta: string[] | undefined;
    if (fd.has("dodatnaMestaPoslato")) {
      const d = procitajDodatnaMesta(fd.getAll("dodatnoMesto"), mesto, MAX_MESTA_OGLASA, razresiMesto);
      if (!d) return await greska(PORUKA_MESTO_IZ_SPISKA, 400);
      if (!mesto && d.length > 0) return await greska("Prvo izaberi glavno mesto oglasa.", 400);
      dodatnaMesta = d;
    }
    // Kategoriju menja sam oglašivač (odluka vlasnika 27.12.2026); bez polja ostaje zatečena.
    const category = fd.has("category") ? String(fd.get("category")).trim() : listing.category;
    if (category !== listing.category && !jeKategorija(category))
      return await greska("Izaberi kategoriju sa spiska.", 400);
    // „Domaća hrana” se menja samo kad je obrazac šalje; vreme prve izjave ostaje.
    let domacaHranaAt: Date | null | undefined;
    if (fd.has("domacaHranaPoslato")) {
      const oznaceno = fd.get("domacaHrana") === "1";
      if (oznaceno && !listing.domacaHranaAt) {
        if (!smeOznakaDomaceHrane({ tip: listing.tip, category }))
          return await greska("Kao domaća hrana označava se samo ponuda u kategoriji hrane.", 400);
        const zatvoreno = await proveriDeoSistema(session.user.id, "GAZDINSTVA");
        if (zatvoreno) return zatvoreno;
        domacaHranaAt = new Date();
      } else if (!oznaceno) domacaHranaAt = null;
    }
    // Oglas koji izađe iz hrane gubi izjavu, i kad je obrazac ne pošalje.
    if (listing.domacaHranaAt && !smeOznakaDomaceHrane({ tip: listing.tip, category })) domacaHranaAt = null;
    // Iznos se čita za oba smera: i potražnja nosi iznos koji naručilac predlaže
    // (Fiksan / Raspon / Po dogovoru, odluka vlasnika 29.11.2026). Zatečena potražnja
    // dolazi sa `DOGOVOR`, pa izmena ostalih polja ne traži da se iznos upiše.
    const cena = parsirajCenu(cenaTipRaw, priceRaw, cenaDoRaw);
    if (!cena.ok)
      return await greska(cena.error, 400);

    // keepImages — niz indeksa postojećih slika koje treba zadržati. Validiramo da je
    // zaista niz brojeva (ne pada na neispravnom JSON-u, ne prihvata ne-niz vrednosti).
    let keepParsed: unknown;
    try { keepParsed = JSON.parse(keepRaw); } catch { keepParsed = []; }
    const keepIndices: number[] = Array.isArray(keepParsed)
      ? keepParsed.filter((x): x is number => Number.isInteger(x))
      : [];
    const zadrzaneSlike = listing.images.filter((_, i) => keepIndices.includes(i));
    const uklonjeneSlike = listing.images.filter((_, i) => !keepIndices.includes(i));

    // Neverifikovanom oglašivaču sadržinski minimum važi i pri IZMENI, ne samo pri
    // objavi — inače bi se zaobišao u dva poteza: objavi pun oglas, pa mu skini
    // slike i skrati opis. Proverava se PRE slanja na R2, da odbijena izmena ne
    // ostavi datoteke za sobom. (Smer oglasa se ovom rutom uopšte ne menja, pa
    // neverifikovani ne može ni da prebaci sopstvenu ponudu u potražnju.)
    const ukupno = zadrzaneSlike.length;
    const brojNovih = Array.from({ length: MAX_IMAGES - ukupno }, (_, i) =>
      fd.get(`nova_slika_${i}`) as File | null,
    ).filter((f) => f && f.size > 0).length;

    const vlasnik = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { verified: true },
    });
    // Uslovi objave važe i pri IZMENI, inače se zaobilaze u dva poteza: fotografija za
    // svakoga (odluka vlasnika 28.12.2026), ceo sadržinski minimum za neverifikovanog.
    const smem = smeDaPostaviOglas({
      verifikovan: !!vlasnik?.verified,
      oglas: {
        tip: listing.tip,
        title,
        description,
        category,
        location: mesto,
        images: Array(ukupno + brojNovih).fill(""),
      },
    });
    if (!smem.ok) return await greska(smem.razlog, smem.status);

    // Nove slike — R2 u produkciji, fallback na lokalni disk za dev. Na
    // serverless-u je disk samo za čitanje, pa nepodešeno skladište mora da se
    // kaže rečenicom, a ne da stigne kao EROFS iz `writeFile`.
    const useR2 = r2Konfigurisan();
    const imaNovih = Array.from({ length: MAX_IMAGES - ukupno }, (_, i) =>
      fd.get(`nova_slika_${i}`) as File | null,
    ).some((f) => f && f.size > 0);
    if (!useR2 && imaNovih && process.env.VERCEL)
      return await greska("Fotografije trenutno ne možemo da primimo. Pokušaj ponovo kasnije.", 503);
    const noveSlike: string[] = [];
    for (let i = 0; i < MAX_IMAGES - ukupno; i++) {
      const file = fd.get(`nova_slika_${i}`) as File | null;
      if (!file || file.size === 0) continue;
      if (file.size > MAX_SIZE)
        return await greska("Slika je prevelika. Najviše 5 MB.", 400);
      if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type))
        return await greska(
          "Slika mora biti JPG, PNG ili WebP. Fotografiju sa iPhone-a (HEIC) sačuvaj kao JPG.",
          400,
        );

      const ext = file.type === "image/png" ? ".png" : file.type === "image/webp" ? ".webp" : ".jpg";
      const fname = `${randomUUID()}${ext}`;
      if (useR2) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const url = await sacuvajNaR2(`oglasi/${id}/${fname}`, buffer, file.type);
        noveSlike.push(url);
      } else {
        const dir = path.join(process.cwd(), "storage", "oglasi", id);
        await mkdir(dir, { recursive: true });
        await writeFile(path.join(dir, fname), Buffer.from(await file.arrayBuffer()));
        noveSlike.push(`storage/oglasi/${id}/${fname}`);
      }
    }

    // Best-effort brisanje uklonjenih slika sa R2 (legacy/lokalne se preskaču).
    for (const url of uklonjeneSlike) await obrisiSaR2(url);

    await prisma.marketplaceListing.update({
      where: { id },
      data: {
        title,
        description,
        cenaTip: cena.cenaTip,
        price: cena.price,
        cenaDo: cena.cenaDo,
        category,
        location: mesto,
        ...(dodatnaMesta !== undefined && { dodatnaMesta }),
        ...(domacaHranaAt !== undefined && { domacaHranaAt }),
        phone: phone || null,
        images: [...zadrzaneSlike, ...noveSlike],
      },
    });

    // Nalog bez mesta dobija mesto sa oglasa. Ne baca.
    await upisiMestoSaOglasa(session.user.id, mesto);

    // Doprinos sadržaju platforme (Pravilnik čl. 38) i pri IZMENI, ne samo pri objavi.
    //
    // 🔴 Bez ovoga oglas koji u trenutku objave nije ispunjavao sadržinski minimum
    // (potvrđenom članu se minimum pri objavi ne proverava, pa mu oglas bez
    // fotografije prolazi) nikad ne bi ušao u red čekanja — dopuna izmenom ga ne bi
    // vratila. Isto je važilo i posle odbijanja, iako obaveštenje koje korisnik tada
    // dobije izričito kaže: „Kad ga dopuniš ili objaviš bolji, doprinos se ponovo
    // razmatra." Kod je to obećanje ispunjavao samo za „objavi bolji".
    //
    // Jednokratnost kanala i dalje drži BAZA (`DoprinosSadrzaju.userId @unique`), ne
    // ovaj poziv: ko doprinos već ima — zabeležen ili evidentiran — dobija P2002 i
    // funkcija tiho vraća `false`. Sama proverava tip oglasa, minimum i maloletstvo,
    // pa se ti uslovi ovde ne dupliraju. Van transakcije je i ne baca — evidentiranje
    // vodi u `emitujPoen()`, koji otvara sopstvenu.
    await zabeleziDoprinos(session.user.id, {
      id,
      tip: listing.tip,
      title,
      description,
      category,
      location: mesto,
      images: [...zadrzaneSlike, ...noveSlike],
    });
    // Dopunjen oglas može da bude treći oglas domaće hrane, ili dopuna posle vraćanja. Ne baca.
    await probajPoslatiNaPregled(session.user.id);
    await probajEvidentiratiDomacuHranu(session.user.id);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/pijaca/[id]]", err);
    return await greska("Nešto nije uspelo kod nas. Pokušaj ponovo za koji minut.", 500);
  }
}
