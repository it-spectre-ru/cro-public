import { useEffect, useState } from "react";
import { AUDIT_DRAFT_KEY } from "./constants";

function readDraft() {
  try {
    return sessionStorage.getItem(AUDIT_DRAFT_KEY) ?? "";
  } catch {
    return "";
  }
}

export function useAuditDraft() {
  const [url, setUrl] = useState("");
  useEffect(() => {
    setUrl(readDraft());
  }, []);

  function updateDraft(value: string) {
    setUrl(value);
    try {
      if (value) sessionStorage.setItem(AUDIT_DRAFT_KEY, value);
      else sessionStorage.removeItem(AUDIT_DRAFT_KEY);
    } catch {
      return;
    }
  }

  return { url, updateDraft };
}
