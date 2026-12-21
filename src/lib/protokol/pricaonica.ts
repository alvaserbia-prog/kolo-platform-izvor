/**
 * Pričaonica — uslov nad porukama koje se prikazuju.
 *
 * Jedan ulaz koji vraća gotov uslov nad `ChatMessage`, da Početna, ruta i brojač
 * uz Početnu ne izvode svaki svoj (isti kvar je već jednom napravljen: pravilo je
 * bilo tačno u ruti, a Početna je čitala sopstvenim upitom).
 *
 * Kolona `soba` ostaje u uslovu: u bazi postoje poruke nekadašnje dečje sobe
 * (`ChatSoba.DECA`, istorija), koje se u Pričaonici ne prikazuju.
 */
import { ChatSoba, type Prisma } from "@/generated/prisma/client";

/**
 * Uslov nad porukama Pričaonice. Uklonjene poruke (Uslovi čl. 29 st. 2) nestaju
 * za sve, i za autora.
 *
 * `bezSvojih` služi badge-u uz Početnu: brojati i sopstvene poruke dalo bi broj
 * koji se ne može spustiti.
 */
export function usloviSobeOdraslih(
  userId: string,
  opcije: { bezSvojih?: boolean } = {},
): Prisma.ChatMessageWhereInput {
  return {
    uklonjenoAt: null,
    soba: ChatSoba.ODRASLI,
    ...(opcije.bezSvojih ? { userId: { not: userId } } : {}),
  };
}
