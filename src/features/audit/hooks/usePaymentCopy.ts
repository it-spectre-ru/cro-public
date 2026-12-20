import { useState, useRef, useEffect } from "react";
import { COPY_FEEDBACK_MS } from "./constants";

export function usePaymentCopy() {
  const [copiedField, setCopiedField] = useState<"address" | "amount" | null>(null);
  const copySequence = useRef(0);

  useEffect(
    () => () => {
      copySequence.current = 0;
    },
    [],
  );

  function clearCopy() {
    copySequence.current++;
    setCopiedField(null);
  }

  async function handleCopy(value: string, field: "address" | "amount") {
    const sequence = ++copySequence.current;
    setCopiedField(null);
    try {
      await navigator.clipboard.writeText(value);
      if (sequence !== copySequence.current) return;
      setCopiedField(field);
      window.setTimeout(() => {
        if (sequence === copySequence.current) setCopiedField(null);
      }, COPY_FEEDBACK_MS);
    } catch {
      return;
    }
  }

  return { copiedField, handleCopy, clearCopy };
}
