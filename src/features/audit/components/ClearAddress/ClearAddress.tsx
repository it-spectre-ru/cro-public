import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ClearButton } from "./styles";

export function ClearAddress({ onClear }: { onClear: () => void }) {
  const { t } = useTranslation("audit");
  return (
    <ClearButton type="button" variant="ghost" aria-label={t("clearUrl")} onClick={onClear}>
      <X size={17} aria-hidden />
    </ClearButton>
  );
}
