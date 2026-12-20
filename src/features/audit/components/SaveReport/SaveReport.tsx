import { Notice } from "@/ui/reui";
import { Bookmark, Copy, Mail, Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Locale } from "@/i18n";
import type { ReportDeliveryOptions } from "@/lib/predict-types";
import { Button, Field, Status } from "@/ui";
import { useSaveReport } from "@features/audit/hooks";
import { Actions, ChannelLink, EmailForm, Heading, Reminder, SavePanel } from "./styles";

type Props = { auditId: string; locale: Locale; options: ReportDeliveryOptions };

export function SaveReport({ auditId, locale, options }: Props) {
  const { t } = useTranslation("report", { keyPrefix: "saveReport" });
  const save = useSaveReport(auditId, locale, options);
  return (
    <SavePanel as="section" aria-labelledby="save-report-title">
      <Heading>
        <Bookmark size={19} aria-hidden="true" />
        <h2 id="save-report-title">{t("title")}</h2>
      </Heading>
      <p>{t("description")}</p>
      {options.reminder && (options.email || options.telegramBot) && (
        <Reminder>
          <input
            type="checkbox"
            checked={save.reminder}
            onChange={(event) => save.setReminder(event.currentTarget.checked)}
            disabled={save.pending}
          />
          {t(options.email && !options.telegramBot ? "emailReminder" : "reminder")}
        </Reminder>
      )}
      {options.email && (
        <EmailForm onSubmit={save.sendEmail}>
          <label htmlFor="save-report-email">{t("email")}</label>
          <Field
            id="save-report-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
          />
          <Button type="submit" disabled={save.pending}>
            {t(save.pending ? "sending" : "sendEmail")}
          </Button>
          {save.feedback &&
            (save.feedback === "sent" || save.feedback === "sentReminder" ? (
              <Notice>{t(save.feedback)}</Notice>
            ) : (
              <Status role="status">{t(save.feedback)}</Status>
            ))}
        </EmailForm>
      )}
      <Actions>
        {save.link && (
          <ChannelLink variant="secondary" href={save.telegram} rel="noreferrer" target="_blank">
            <Send size={16} aria-hidden="true" />
            {t(options.telegramBot ? "telegramBot" : "telegramShare")}
          </ChannelLink>
        )}
        {!options.email && save.mailto && (
          <ChannelLink variant="secondary" href={save.mailto}>
            <Mail size={16} aria-hidden="true" />
            {t("openMail")}
          </ChannelLink>
        )}
        <Button type="button" variant="secondary" onClick={save.copyLink} disabled={!save.link}>
          <Copy size={16} aria-hidden="true" />
          {t("copy")}
        </Button>
      </Actions>
      {options.telegramBot && <Status>{t("telegramStart")}</Status>}
      {save.copyState === "copied" && <Notice key={save.copyAttempt}>{t("copied")}</Notice>}
      {save.copyState === "manual" && <Field value={save.link} readOnly aria-label={t("url")} />}
    </SavePanel>
  );
}
