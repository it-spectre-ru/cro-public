import { useState } from "react";
export function useImageStatus() {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  return { status, loaded: () => setStatus("ready"), failed: () => setStatus("error") };
}
