import { useRouterState, type ErrorComponentProps } from "@tanstack/react-router";
import { getLocaleInstance, resolveLocale } from "@/i18n";
import { TriangleAlert } from "lucide-react";

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}

export function AppErrorComponent({ error }: ErrorComponentProps) {
  const locale = useRouterState({ select: (state) => resolveLocale(state.location.search.lang) });
  const t = getLocaleInstance(locale).getFixedT(locale, "common");
  return (
    <main
      className={
        "flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center " +
        "bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50"
      }
    >
      <span className="text-red-500" aria-hidden="true">
        <TriangleAlert className="size-10" strokeWidth={2} />
      </span>
      <h1 className="text-lg font-semibold">{t("errorTitle")}</h1>
      <p className="max-w-md text-sm break-words text-zinc-500 dark:text-zinc-400">
        {errorMessage(error, t("errorFallback"))}
      </p>
    </main>
  );
}
