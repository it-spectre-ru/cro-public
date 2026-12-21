import { useEffect, useState, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import type { LeadItem } from "../blackHoleTypes";

export function useLeadFlow(busy: boolean) {
  const { t } = useTranslation("audit");
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  function clearInteraction() {
    setHover(false);
    setFocus(false);
  }
  useEffect(() => {
    if (busy) clearInteraction();
  }, [busy]);
  const leads: LeadItem[] = [
    { id: "new", label: t("flow.new"), shortLabel: t("flow.form") },
    { id: "amount", icon: "rub", label: "24 500 ₽" },
    { id: "call", icon: "phone", label: t("flow.call"), shortLabel: t("flow.phone") },
    { id: "quote", label: t("flow.quote"), shortLabel: t("flow.shortQuote") },
    { id: "sale", icon: "usd", label: "$ 320" },
    { id: "lead", label: t("flow.lead"), shortLabel: "14:20" },
    { id: "phone", icon: "phone", label: t("flow.phone") },
    { id: "order", icon: "rub", label: "8 900 ₽" },
  ];
  return {
    leads,
    paused: busy || hover || focus,
    events: {
      onPointerEnter: (event: PointerEvent) => setHover(event.pointerType === "mouse"),
      onPointerLeave: () => setHover(false),
      onFocus: () => setFocus(true),
      onBlur: () => setFocus(false),
    },
  };
}
