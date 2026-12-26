"use client";

import Image, { type ImageProps } from "next/image";
import { useState, type ReactNode } from "react";

/**
 * Slika oglasa sa rezervnim prikazom.
 *
 * Kad slika ne stigne (skladište ne odgovori, oglas obrisan, mreža), pretraživač
 * je crtao ikonicu polomljene slike i `alt` tekst preko praznog polja od 180 px.
 * Sada se umesto toga prikazuje isto što i oglas bez slike — `rezerva`
 * (ikonica kategorije). Važi za Pijacu, naslovnu, profil i detalj oglasa.
 *
 * `ispuna` (odluka vlasnika 09.12.2026): slika se prikazuje CELA (`object-contain`),
 * a ostatak okvira popunjava ista slika, uvećana i zamućena. Okvir je tako uvek pun,
 * a uspravna fotografija se ne seče — `object-cover` je odsecao vrh i dno (05.12.2026).
 * Obe slike imaju isti `src` i `sizes`, pa pretraživač sliku preuzima jednom.
 */
export default function SlikaOglasa({
  rezerva,
  ispuna = false,
  className = "",
  ...props
}: ImageProps & { rezerva: ReactNode; ispuna?: boolean }) {
  // Pamti se izvor koji nije stigao, pa zamenjena fotografija dobija novu priliku.
  const [palaSrc, setPalaSrc] = useState<ImageProps["src"] | null>(null);
  const pala = palaSrc !== null && palaSrc === props.src;
  if (pala) return <>{rezerva}</>;
  if (!ispuna) return <Image {...props} className={className} onError={() => setPalaSrc(props.src)} />;
  return (
    <>
      <Image
        {...props}
        alt=""
        aria-hidden
        // Zamućenje sa strane fotografije (primedbe vlasnika 20. i 21.12.2026: „ružno"):
        // samo boje fotografije, bez oblika. Uvećana slika da ivice zamućenja ne propuste
        // prazninu, a preko nje blag svetao sloj, da pozadina ne konkuriše fotografiji.
        className="object-cover scale-150 opacity-70"
        style={{ filter: "blur(96px) saturate(1.3)" }}
        onError={() => setPalaSrc(props.src)}
      />
      <span aria-hidden className="absolute inset-0 bg-white/30" />
      <Image {...props} className={`object-contain ${className}`} onError={() => setPalaSrc(props.src)} />
    </>
  );
}
