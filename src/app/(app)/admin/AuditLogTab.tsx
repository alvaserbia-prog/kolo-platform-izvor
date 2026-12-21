"use client";

import { intlTag } from "@/lib/format";
import { useTranslations, useLocale } from "next-intl";
import { klaseKartice } from "@/components/ui/Kartica";
import Pseudonim from "@/components/Pseudonim";
import { klaseDugmeta } from "@/components/ui/Dugme";
import PraznoStanje from "@/components/ui/PraznoStanje";
import type { AuditLogEntry } from "./admin-tipovi";

export default function AuditLogTab({ logs, onRefresh }: { logs: AuditLogEntry[]; onRefresh: () => void }) {
  const locale = useLocale();
  const t = useTranslations("admin");
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-kolo-muted">{t("audit_zapisa", { count: logs.length })}</p>
        <button onClick={onRefresh}
          className={klaseDugmeta({ varijanta: "sekundarno", velicina: "md" })}>
          {t("audit_osvjezi")}
        </button>
      </div>

      <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
        {logs.length === 0 ? (
          <PraznoStanje naslov={t("audit_nema")} />
        ) : (
          logs.map((l, i) => (
            <div key={l.id} className={`px-4 py-3 ${i < logs.length - 1 ? "border-b border-kolo-border" : ""}`}>
              <div className="flex justify-between items-start gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-semibold text-kolo-green-700">{l.akcija}</span>
                    {l.targetId && (
                      <span className="text-xs text-kolo-muted truncate max-w-32">{l.targetId}</span>
                    )}
                  </div>
                  <p className="text-xs text-kolo-muted mt-0.5">
                    <Pseudonim>{l.adminPseudonim}</Pseudonim>
                    {l.detalji && <span className="text-kolo-muted"> — {l.detalji}</span>}
                  </p>
                </div>
                <span className="text-xs text-kolo-muted shrink-0">
                  {new Date(l.createdAt).toLocaleString(intlTag(locale), {
                    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
                  })}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
