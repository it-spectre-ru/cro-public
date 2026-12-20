import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { APP_NAME } from "@/constants";
import { hostOf } from "../utils";

function setTitle(title: string) {
  const previous = document.title;
  document.title = title;
  return () => {
    if (document.title === title) document.title = previous;
  };
}

export function useReportTitle(url?: string) {
  const { t } = useTranslation("audit");
  const title = url ? t("reportTitle", { host: hostOf(url), appName: APP_NAME }) : null;
  useEffect(() => {
    if (title) return setTitle(title);
  }, [title]);
}
