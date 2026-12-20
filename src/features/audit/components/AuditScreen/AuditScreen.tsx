import { ReportComparison } from "../ReportComparison";
import type { ReportDeliveryOptions, ReportOffer } from "@/lib/predict-types";
import { useTranslation } from "react-i18next";
import { AlertCircle, ArrowRight, ArrowUpLeft, Link2 } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { APP_NAME } from "@/constants";
import { Status } from "@/ui";
import { useAuditScreen, useVortex } from "@features/audit/hooks";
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

function Vortex() {
  const ref = useVortex();
  return <ScanGraphic ref={ref} aria-hidden="true" />;
}

export function AuditScreen({ offer, delivery }: { offer: ReportOffer; delivery: ReportDeliveryOptions }) {
  const { t } = useTranslation("audit");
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
            <Headline id="audit-title">{t("headline")}</Headline>
            <Lead>{t("intro")}</Lead>
          </Intro>

          {payNote && <Message role="status">{payNote}</Message>}

          <Form onSubmit={onSubmit} noValidate>
            {attribution && <input type="hidden" name="niche_slug" value={attribution} />}
            {confirming ? (
              <Message role="status">{t("confirmingPayment")}</Message>
            ) : phase === "loading" ? (
              <Progress>
                <ProgressHeading>
                  <span role="status">{analysis.label}</span>
                  <strong aria-hidden="true">{analysis.percent}%</strong>
                </ProgressHeading>
                <ProgressTrack
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={analysis.percent}
                  aria-label={t("progress")}
                >
                  <span style={{ width: analysis.percent + "%" }} />
                </ProgressTrack>
              </Progress>
            ) : (
              <FormFields>
                <FieldLabel htmlFor="page-url">{t("urlLabel")}</FieldLabel>
                <InputWrap>
                  <Link2 size={18} aria-hidden="true" />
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
                <SubmitNote>{t("noCardRequired")}</SubmitNote>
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
              <ReportComparison offer={offer} />
              <AuditPreview url={url} changeUrl={changeUrl} onSubmit={onSubmit} clientError={nicheError} />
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
              </Examples>
            </>
          )}
        </>
      )}
    </Page>
  );
}
