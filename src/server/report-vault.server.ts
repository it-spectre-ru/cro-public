import type { GatedReport } from "@/lib/predict-types";
import { REPORT_VAULT_TTL_MS } from "./constants.ts";

const vault = new Map<string, { at: number; gated: GatedReport }>();

export function rememberGated(id: string, gated: GatedReport) {
  const now = Date.now();
  for (const [key, entry] of vault) {
    if (now - entry.at > REPORT_VAULT_TTL_MS) vault.delete(key);
  }
  vault.set(id, { at: now, gated });
}

export function unlockGated(id: string): { code: "PAYMENT_REQUIRED" | "REPORT_NOT_FOUND"; message: string } {
  const known = vault.has(id);
  if (!known) {
    return {
      code: "REPORT_NOT_FOUND",
      message: "Отчёт не найден или устарел. Запустите проверку ещё раз.",
    };
  }
  return {
    code: "PAYMENT_REQUIRED",
    message: "Оплата ещё не подключена. Правки, ожидаемый лифт и анти-паттерны остаются закрытыми, пока нет подтверждённого платежа.",
  };
}
