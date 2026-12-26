"use client";

import { useSkrolPamcenje } from "@/hooks/useSkrolPamcenje";

/** Povratak na isto mesto za gosta, čiji raspored nema `AppShell`. */
export default function PamtiSkrol() {
  useSkrolPamcenje();
  return null;
}
