import { ReportComparison } from "../ReportComparison";
import type { ReportDeliveryOptions, ReportOffer } from "@/lib/predict-types";
import { useTranslation } from "react-i18next";
import {
  ShieldCheck,
  ArrowUpRight,
  ArrowUp,
  AlertCircle,
  ArrowRight,
  ArrowUpLeft,
  Link2,
} from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { APP_NAME } from "@/constants";
import { Status } from "@/ui";
import { useAuditScreen, useProgressBar, useVortex } from "@features/audit/hooks";
import { AuditPreview } from "../AuditPreview";
import { AuditReport } from "../AuditReport";
import { examples } from "./constants";
import {
  Brand,
  ExampleButton,
  ExampleGrid,
  ExampleIcon,
  Examples,
  FieldLabel,
  Form,
  FormFields,
  Headline,
  InputWrap,
  Intro,
  Lead,
  Message,
  Page,
  Progress,
  ProgressHeading,
  ProgressTrack,
  ScanGraphic,
  Submit,
  SubmitNote,
  UrlField,
} from "./styles";

function AnalysisProgress({
  step,
  label,
}: Pick<ReturnType<typeof useAuditScreen>["analysis"], "step" | "label">) {
  const { t } = useTranslation("audit");
  const { track, percent } = useProgressBar(step);

  return (
    <Progress>
      <ProgressHeading>
        <span role="status">{label}</span>
        <strong aria-hidden="true">{percent}%</strong>
      </ProgressHeading>
      <ProgressTrack ref={track} value={percent} aria-label={t("progress")} />
    </Progress>
  );
}

function Vortex() {
  const ref = useVortex();
  return <ScanGraphic ref={ref} aria-hidden="true" />;
}

export function AuditScreen({
  offer,
  delivery,
}: {
  offer: ReportOffer;
  delivery: ReportDeliveryOptions;
}) {
  const { t, i18n } = useTranslation("audit");
  const {
    url,
    attribution,
    changeUrl,
    selectExample,
    phase,
    report,
    pro,
    confirming,
    payNote,
    analysis,
    serverError,
    clientError,
    nicheError,
    inputRef,
    resultRef,
    onSubmit,
    reset,
    unlockReport,
  } = useAuditScreen();

  return (
    <Page data-floating={phase === "done" && !pro}>
      <Brand>
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={38} height={38} />
        {APP_NAME}
        <LanguageSwitcher />
      </Brand>

      {phase === "done" && report?.public_report ? (
        <AuditReport
          delivery={delivery}
          report={report}
          resultRef={resultRef}
          pro={pro}
          onReset={reset}
          onUnlocked={unlockReport}
        />
      ) : (
        <>
          <Intro aria-labelledby="audit-title">
            <Vortex />
            <Headline id="audit-title">
              {t("headline")} <span>{t("headlineAccent")}</span>
            </Headline>
            <Lead>{t("intro")}</Lead>
          </Intro>

          {payNote && <Message role="status">{payNote}</Message>}

          <Form onSubmit={onSubmit} noValidate>
            {attribution && <input type="hidden" name="niche_slug" value={attribution} />}
            {confirming ? (
              <Message role="status">{t("confirmingPayment")}</Message>
            ) : phase === "loading" ? (
              <AnalysisProgress step={analysis.step} label={analysis.label} />
            ) : (
              <FormFields>
                <FieldLabel htmlFor="page-url">{t("urlLabel")}</FieldLabel>
                <InputWrap>
                  <Link2 size={21} aria-hidden="true" />
                  <UrlField
                    ref={inputRef}
                    id="page-url"
                    name="url"
                    type="url"
                    inputMode="url"
                    autoComplete="url"
                    spellCheck={false}
                    placeholder={t("urlPlaceholder")}
                    value={url}
                    aria-invalid={Boolean(clientError)}
                    aria-describedby={clientError ? "url-error" : undefined}
                    onChange={(event) => changeUrl(event.currentTarget.value)}
                  />
                </InputWrap>
                {clientError && (
                  <Status role="alert" id="url-error">
                    {clientError}
                  </Status>
                )}
                <Submit type="submit">
                  {t("submit")} <ArrowRight size={17} aria-hidden="true" />
                </Submit>
                <SubmitNote>
                  <span>
                    <ShieldCheck size={16} aria-hidden />
                    {t("noCardRequired")}
                  </span>
                  <a href={`${import.meta.env.BASE_URL}example-report?lang=${i18n.language}`}>
                    {t("sampleLink")} <ArrowUpRight size={16} aria-hidden />
                  </a>
                </SubmitNote>
              </FormFields>
            )}
          </Form>

          {serverError && (
            <Message role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <div>
                <strong>{t("predictionFailed")}</strong>
                <p>{serverError}</p>
              </div>
            </Message>
          )}

          {phase === "idle" && !confirming && (
            <>
              <AuditPreview
                url={url}
                changeUrl={changeUrl}
                onSubmit={onSubmit}
                clientError={nicheError}
              />
              <ReportComparison offer={offer} />
              <Examples aria-labelledby="examples-title">
                <h2 id="examples-title">{t("examples")}</h2>
                <p id="examples-hint">{t("examplesHint")}</p>
                <ExampleGrid>
                  {examples.map(({ label, host, url: exampleUrl, tone, Icon }) => (
                    <ExampleButton
                      key={exampleUrl}
                      aria-describedby="examples-hint"
                      type="button"
                      onClick={() => selectExample(exampleUrl)}
                    >
                      <ExampleIcon data-tone={tone}>
                        <Icon size={16} aria-hidden="true" />
                        <ArrowUpLeft size={18} aria-hidden="true" />
                      </ExampleIcon>
                      <span>
                        <strong>{host}</strong>
                        <small>{t(label)}</small>
                      </span>
                    </ExampleButton>
                  ))}
                </ExampleGrid>
                <a href="#page-url">
                  <ArrowUp size={18} />
                  {t("submit")}
                </a>
              </Examples>
            </>
          )}
        </>
      )}
    </Page>
  );
}
